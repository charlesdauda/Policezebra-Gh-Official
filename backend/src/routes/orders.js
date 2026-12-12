import { Router } from "express";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";

import { db, schema } from "../db/index.js";
import { env } from "../config/env.js";

import { createPendingOrder } from "../services/orders.js";
import { quoteOrder } from "../services/quotes.js";
import { HttpError } from "../utils/httpError.js";
import { notifyAdminIfEnabled } from "../services/notifications.js";
import { sendNewOrderNotificationEmail } from "../services/email.js";

const router = Router();

const { orders, storeSettings } = schema;

const checkoutSchema = z.object({
  customer: z.object({
    fullName: z.string().trim().min(2).max(180),
    email: z.email().max(254),
    phone: z.string().trim().min(7).max(40),
    region: z.string().trim().min(2).max(100),
    city: z.string().trim().min(2).max(120),
    address: z.string().trim().min(5).max(1000),
    mapsLink: z.union([z.literal(""), z.url().max(1000)]).optional(),
    instructions: z.string().trim().max(1000).optional(),
  }),

  expectedTotalPesewas: z.number().int().positive().optional(),

  items: z.array(
    z.object({
      productId: z.string().min(1).max(120),
      color: z.string().trim().min(1).max(80),
      size: z.string().trim().min(1).max(40),
      quantity: z.number().int().min(1).max(10),
    }),
  ).min(1).max(30),
}).strict();


/**
 * Prevent new orders when the store is closed or in maintenance mode.
 */
async function assertStoreCanAcceptOrders() {
  const [settings] = await db
    .select({
      storeOpen: storeSettings.storeOpen,
      maintenanceMode: storeSettings.maintenanceMode,
    })
    .from(storeSettings)
    .where(eq(storeSettings.id, "main"))
    .limit(1);

  // Fail closed if the store settings record is missing.
  if (!settings) {
    throw new HttpError(
      503,
      "Store availability could not be confirmed. Please try again later.",
    );
  }

  if (settings.maintenanceMode) {
    throw new HttpError(
      503,
      "Our store is temporarily undergoing maintenance. Please try again later.",
    );
  }

  if (!settings.storeOpen) {
    throw new HttpError(
      403,
      "Our store is currently closed and is not accepting new orders.",
    );
  }
}

/**
 * Get a price quote using server-side product prices.
 */
router.post("/quote", async (req, res, next) => {
  try {
    const input = z.object({
      items: checkoutSchema.shape.items,
    }).parse(req.body);

    const quote = await quoteOrder(input.items);

    res.json({ quote });
  } catch (error) {
    next(error);
  }
});

/**
 * Create a guest order for manual payment processing.
 *
 * The order is created and stock is reserved.
 * No payment gateway is initiated.
 * The order remains pending until an administrator
 * reviews and approves it.
 */
router.post("/", async (req, res, next) => {
  try {
    // Confirm the store can accept orders first.
    await assertStoreCanAcceptOrders();

    const input = checkoutSchema.parse(req.body);

    // Create the order using server-side prices.
    // The default reservation expiry is null (indefinite).
    const createdOrder = await createPendingOrder(input);

    const { order } = createdOrder;

    try {
      const emailResult = await sendNewOrderNotificationEmail({
        order,
        items: createdOrder.itemSnapshots,
      });
      console.info(
        `New order alert sent for ${order.orderNumber} to ${emailResult.recipientEmail}.`,
      );
    } catch (emailError) {
      console.error(
        `New order alert failed for ${order.orderNumber} to ${env.STORE_ORDER_NOTIFICATION_EMAIL}:`,
        emailError.message,
      );
    }

    // Notify the admin about the new order.
    // Notification failure must not make an already-created order
    // appear unsuccessful to the customer.
    try {
      await notifyAdminIfEnabled(db, "newOrders", {
        type: "new_order",
        title: "New order received",
        message: `Order ${order.orderNumber} was placed by ${order.customerName}. Awaiting review and approval.`,
        targetUrl: `/admin/orders/${order.id}`,
        entityId: order.id,
        dedupeKey: `new_order:${order.id}`,
      });
    } catch (notificationError) {
      console.error(
        `Dashboard notification failed for order ${order.orderNumber}:`,
        notificationError.message,
      );
    }

    return res.status(201).json({
      orderNumber: order.orderNumber,
      totalPesewas: order.totalPesewas,
      currency: "GHS",
      status: order.status,
      paymentStatus: "pending",
      message:
        "Your order has been received and is awaiting review. You will receive an email after it has been reviewed.",
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Look up an order using the order number and customer email.
 */
router.get("/lookup", async (req, res, next) => {
  try {
    const parsed = z.object({
      orderNumber: z.string().min(5).max(40),
      email: z.email().max(254),
    }).safeParse(req.query);

    if (!parsed.success) {
      throw new HttpError(
        400,
        "Enter a valid order number and email address.",
      );
    }

    const [order] = await db.select({
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      customerName: orders.customerName,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      totalPesewas: orders.totalPesewas,
      currency: sql`'GHS'`,
    })
      .from(orders)
      .where(
        and(
          eq(orders.orderNumber, parsed.data.orderNumber),
          eq(orders.customerEmail, parsed.data.email.toLowerCase()),
        ),
      )
      .limit(1);

    if (!order) {
      throw new HttpError(
        404,
        "We couldn't find an order matching those details.",
      );
    }

    res.json({ order });
  } catch (error) {
    next(error);
  }
});

/**
 * Check the current order status.
 * The email address is required to prevent exposing order details
 * through an order number alone.
 */
router.get("/:orderNumber/status", async (req, res, next) => {
  try {
    const email = typeof req.query.email === "string"
      ? req.query.email.trim().toLowerCase()
      : "";

    if (!email) {
      throw new HttpError(
        400,
        "An email address is required to check an order.",
      );
    }

    const [order] = await db.select({
      orderNumber: orders.orderNumber,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      paidAt: orders.paidAt,
      updatedAt: orders.updatedAt,
    })
      .from(orders)
      .where(
        and(
          eq(orders.orderNumber, req.params.orderNumber),
          eq(orders.customerEmail, email),
        ),
      )
      .limit(1);

    if (!order) {
      throw new HttpError(404, "Order not found.");
    }

    res.json({ order });
  } catch (error) {
    next(error);
  }
});

export default router;