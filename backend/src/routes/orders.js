import { Router } from "express";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";

import { db, schema } from "../db/index.js";

import {
  createPendingOrder,
  releaseOrderReservation,
} from "../services/orders.js";

import { quoteOrder } from "../services/quotes.js";
import { chargeMobileMoney } from "../services/paystack.js";
import { requirePaystackConfig } from "../config/paystack.js";
import { HttpError } from "../utils/httpError.js";
import { notifyAdminIfEnabled } from "../services/notifications.js";

const router = Router();

const { orders, payments, storeSettings } = schema;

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

  payment: z.object({
    provider: z.enum(["mtn", "vod", "atl"]),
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
 * Create an order and initiate a Ghana Mobile Money charge.
 *
 * New orders are rejected when the store is closed or in
 * maintenance mode.
 *
 * The customer remains on the website. Paystack sends the approval
 * request to the selected Mobile Money number.
 *
 * An initial Paystack response is never treated as proof of payment.
 * Payment is confirmed separately through verification/webhooks.
 */
router.post("/", async (req, res, next) => {
  let createdOrder;
  let paymentRecordCreated = false;

  try {
    // Check store availability BEFORE creating an order,
    // reserving stock or initiating a Paystack payment.
    await assertStoreCanAcceptOrders();

    requirePaystackConfig();

    const input = checkoutSchema.parse(req.body);

    // Create the order and reserve stock using server-side prices.
    createdOrder = await createPendingOrder(input);

    const { order } = createdOrder;

    // Create the payment record BEFORE contacting Paystack.
    // This ensures that the reference exists in our database if
    // Paystack processes the request but the network response is lost.
    await db.insert(payments).values({
      orderId: order.id,
      paystackReference: order.reference,
      amountPesewas: order.totalPesewas,
      currency: "GHS",
      channel: "mobile_money",
      status: "initialized",
    });

    paymentRecordCreated = true;

    let charge;

    try {
      charge = await chargeMobileMoney({
        email: order.customerEmail,
        amountPesewas: order.totalPesewas,
        reference: order.reference,
        phone: order.customerPhone,
        provider: input.payment.provider,
        metadata: {
          order_number: order.orderNumber,
          order_id: order.id,
          payment_provider: input.payment.provider,
        },
      });
    } catch (error) {
      /*
       * A Paystack 4xx response normally means the request was rejected.
       * In that case, release the stock reservation.
       *
       * Network errors and server errors are ambiguous: Paystack may
       * have received the request even though our server did not receive
       * its response. Keep the order pending so we do not release stock
       * while a customer may still be approving a payment.
       */
      if (error.status >= 400 && error.status < 500) {
        await releaseOrderReservation(order.id, "failed");

        throw new HttpError(
          402,
          error.message || "Paystack could not initiate this Mobile Money payment.",
        );
      }

      console.error(
        "Mobile Money charge response could not be confirmed:",
        error.message,
      );

      await notifyAdminIfEnabled(db, "newOrders", {
        type: "new_order",
        title: "New order received",
        message: `Order ${order.orderNumber} was placed by ${order.customerName}. Payment initiation response is being confirmed.`,
        targetUrl: `/admin/orders/${order.id}`,
        entityId: order.id,
        dedupeKey: `new_order:${order.id}`,
      });

      return res.status(202).json({
        orderNumber: order.orderNumber,
        reference: order.reference,
        amountPesewas: order.totalPesewas,
        totalPesewas: order.totalPesewas,
        currency: "GHS",
        paymentStatus: "pending",
        displayText:
          "We could not confirm the payment request response. Please check your phone and do not submit another order yet.",
        reservationExpiresAt: order.reservationExpiresAt,
      });
    }

    // Save the initial response for troubleshooting and payment tracking.
    await db.update(payments)
      .set({
        gatewayResponse: charge.gatewayResponse,
        updatedAt: new Date(),
      })
      .where(eq(payments.paystackReference, order.reference));

    // A failed initial charge can be safely released.
    if (charge.status === "failed") {
      await releaseOrderReservation(order.id, "failed");

      throw new HttpError(
        402,
        "The Mobile Money payment request could not be started. Please check your number and try again.",
      );
    }

    /*
     * Even if Paystack returns an initial status that looks successful,
     * the order is not marked as paid here. The verification endpoint
     * and webhook handler are responsible for confirming payment.
     */
    await notifyAdminIfEnabled(db, "newOrders", {
      type: "new_order",
      title: "New order received",
      message: `Order ${order.orderNumber} was placed by ${order.customerName}.`,
      targetUrl: `/admin/orders/${order.id}`,
      entityId: order.id,
      dedupeKey: `new_order:${order.id}`,
    });

    return res.status(202).json({
      orderNumber: order.orderNumber,
      reference: order.reference,
      amountPesewas: order.totalPesewas,
      totalPesewas: order.totalPesewas,
      currency: "GHS",
      paymentStatus: "pending",
      displayText:
        charge.displayText ||
        "Check your phone and approve the Mobile Money payment request.",
      reservationExpiresAt: order.reservationExpiresAt,
    });
  } catch (error) {
    /*
     * If order creation succeeded but payment setup failed before
     * the payment request was sent, release the stock reservation.
     *
     * Do not release an order after an ambiguous Paystack response.
     */
    if (createdOrder?.order?.id && !paymentRecordCreated) {
      await releaseOrderReservation(
        createdOrder.order.id,
        "failed",
      ).catch((releaseError) => {
        console.error(
          "Could not release order reservation:",
          releaseError.message,
        );
      });
    }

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