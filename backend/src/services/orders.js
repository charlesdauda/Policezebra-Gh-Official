import crypto from "node:crypto";
import {
  and,
  eq,
  gte,
  lt,
  sql,
} from "drizzle-orm";

import { db, schema } from "../db/index.js";
import { env } from "../config/env.js";
import { HttpError } from "../utils/httpError.js";
import {
  createAdminNotification,
  getStoreNotificationSettings,
} from "./notifications.js";

const {
  products,
  productVariants,
  orders,
  orderItems,
  payments,
  webhookEvents,
  storeSettings,
} = schema;

/**
 * Create a pending order and reserve the selected stock.
 *
 * Product prices are always retrieved from the database.
 * Prices submitted by the frontend are never trusted.
 */
export async function createPendingOrder(input, options = {}) {
  const orderNumber = [
    "PZ",
    Date.now().toString(36).toUpperCase(),
    crypto.randomBytes(3).toString("hex").toUpperCase(),
  ].join("-");

  const reference = `PZ${crypto.randomUUID().replaceAll("-", "")}`;

  // WhatsApp orders reserve stock indefinitely by default.
  // An expiry date can be supplied when needed for another payment flow.
  const reservationExpiresAt =
    options.reservationExpiresAt ?? null;

  const deliveryFeePesewas = env.DELIVERY_FEE_PESEWAS;

  if (
    !Number.isSafeInteger(deliveryFeePesewas) ||
    deliveryFeePesewas < 0
  ) {
    throw new Error(
      "DELIVERY_FEE_PESEWAS must be a non-negative integer.",
    );
  }

  const created = await db.transaction(async (tx) => {
    // Lock the store settings row while checking availability.
    // This prevents a concurrent admin closure from slipping
    // between the availability check and order creation.
    const [settings] = await tx
      .select({
        storeOpen: storeSettings.storeOpen,
        maintenanceMode: storeSettings.maintenanceMode,
        lowStockThreshold: storeSettings.lowStockThreshold,
        notificationSettings: storeSettings.notificationSettings,
      })
      .from(storeSettings)
      .where(eq(storeSettings.id, "main"))
      .for("update")
      .limit(1);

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

    const itemSnapshots = [];
    let subtotalPesewas = 0;

    for (const item of input.items) {
      // Confirm that the product exists and is active.
      const [product] = await tx
        .select()
        .from(products)
        .where(
          and(
            eq(products.id, item.productId),
            eq(products.active, true),
          ),
        )
        .limit(1);

      if (!product) {
        throw new HttpError(
          400,
          `Product ${item.productId} is unavailable.`,
        );
      }

      // Confirm that the selected colour and size are available.
      const [variant] = await tx
        .select()
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, item.productId),
            eq(productVariants.color, item.color),
            eq(productVariants.size, item.size),
            eq(productVariants.active, true),
          ),
        )
        .limit(1);

      if (!variant) {
        throw new HttpError(
          400,
          `The selected option for ${product.name} is unavailable.`,
        );
      }

      // Atomically reserve the requested quantity.
      const [reserved] = await tx
        .update(productVariants)
        .set({
          stockQuantity: sql`${productVariants.stockQuantity} - ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(productVariants.id, variant.id),
            gte(productVariants.stockQuantity, item.quantity),
          ),
        )
        .returning({
          id: productVariants.id,
          stockQuantity: productVariants.stockQuantity,
        });

      if (!reserved) {
        throw new HttpError(
          409,
          `Not enough stock for ${product.name} (${item.color}, ${item.size}).`,
        );
      }

      // Check the saved low-stock notification preference
      // and saved threshold.
      const notificationSettings = {
        newOrders: true,
        successfulPayments: true,
        lowStock: true,
        ...(settings.notificationSettings || {}),
      };

      const threshold = Number(settings.lowStockThreshold ?? 5);

      // Notify only when stock crosses from above the threshold
      // to at or below the threshold.
      if (
        notificationSettings.lowStock &&
        variant.stockQuantity > threshold &&
        reserved.stockQuantity <= threshold
      ) {
        await createAdminNotification(tx, {
          type: "low_stock",
          title: "Low stock alert",
          message: `${product.name} (${item.color}, ${item.size}) has ${reserved.stockQuantity} item(s) remaining.`,
          targetUrl: "/admin/inventory",
          entityId: variant.id,
          dedupeKey: `low_stock:${variant.id}:${crypto.randomUUID()}`,
        });
      }

      // Calculate the line total using the database price.
      const lineTotal =
        product.pricePesewas * item.quantity;

      if (!Number.isSafeInteger(lineTotal)) {
        throw new HttpError(
          400,
          "The order total is too large.",
        );
      }

      subtotalPesewas += lineTotal;

      itemSnapshots.push({
        productId: product.id,
        productName: product.name,
        color: item.color,
        size: item.size,
        quantity: item.quantity,
        unitPricePesewas: product.pricePesewas,
        totalPricePesewas: lineTotal,
      });
    }

    const totalPesewas =
      subtotalPesewas + deliveryFeePesewas;

    if (
      !Number.isSafeInteger(totalPesewas) ||
      totalPesewas <= 0
    ) {
      throw new HttpError(400, "Invalid order total.");
    }

    // Detect price or delivery-fee changes between quote and checkout.
    if (
      input.expectedTotalPesewas !== undefined &&
      input.expectedTotalPesewas !== totalPesewas
    ) {
      throw new HttpError(
        409,
        "The product price or delivery fee has changed. Please review the updated total.",
        {
          updatedTotalPesewas: totalPesewas,
        },
      );
    }

    // Create the pending order.
    const [order] = await tx
      .insert(orders)
      .values({
        orderNumber,
        reference,

        customerName: input.customer.fullName,
        customerEmail: input.customer.email.toLowerCase(),
        customerPhone: input.customer.phone,

        region: input.customer.region,
        city: input.customer.city,
        deliveryAddress: input.customer.address,

        googleMapsLink: input.customer.mapsLink || null,
        deliveryInstructions: input.customer.instructions || null,

        subtotalPesewas,
        deliveryFeePesewas,
        totalPesewas,

        status: "pending",
        reservationExpiresAt,
      })
      .returning();

    // Save an immutable snapshot of the ordered products and prices.
    await tx
      .insert(orderItems)
      .values(
        itemSnapshots.map((item) => ({
          ...item,
          orderId: order.id,
        })),
      );

    return {
      order,
      itemSnapshots,
    };
  });

  return created;
}

/**
 * Release stock reserved for a pending order.
 *
 * The conditional update ensures that stock is restored only once.
 * A paid order cannot accidentally have its stock reservation released.
 */
export async function releaseOrderReservation(
  orderId,
  nextStatus = "failed",
) {
  const allowedStatuses = ["failed", "cancelled"];

  if (!allowedStatuses.includes(nextStatus)) {
    throw new Error("Invalid order release status.");
  }

  await db.transaction(async (tx) => {
    const [claimedOrder] = await tx
      .update(orders)
      .set({
        status: nextStatus,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.id, orderId),
          eq(orders.status, "pending"),
        ),
      )
      .returning({
        id: orders.id,
      });

    // Another process may already have completed or released this order.
    if (!claimedOrder) {
      return;
    }

    const items = await tx
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, orderId));

    // Restore each item's reserved stock.
    for (const item of items) {
      await tx
        .update(productVariants)
        .set({
          stockQuantity: sql`${productVariants.stockQuantity} + ${item.quantity}`,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(productVariants.productId, item.productId),
            eq(productVariants.color, item.color),
            eq(productVariants.size, item.size),
          ),
        );
    }

    // Mark the associated initialized payment as failed.
    await tx
      .update(payments)
      .set({
        status: "failed",
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(payments.orderId, orderId),
          eq(payments.status, "initialized"),
        ),
      );
  });
}

/**
 * Apply a payment only after Paystack verification confirms success.
 *
 * This function checks:
 * - Successful transaction status.
 * - GHS currency.
 * - Correct payment reference.
 * - Exact order amount.
 *
 * It also protects against duplicate webhook events and late payments.
 */
export async function applyVerifiedPayment(
  transaction,
  eventKey = null,
  eventType = "charge.success",
) {
  const reference = transaction?.reference;

  if (
    !reference ||
    transaction.status !== "success" ||
    transaction.currency !== "GHS"
  ) {
    throw new HttpError(
      400,
      "Paystack transaction is not a successful GHS payment.",
    );
  }

  return db.transaction(async (tx) => {
    // Register webhook events inside the same transaction.
    // If payment processing fails, this insertion rolls back too.
    if (eventKey) {
      const inserted = await tx
        .insert(webhookEvents)
        .values({
          eventKey,
          eventType,
        })
        .onConflictDoNothing()
        .returning({
          id: webhookEvents.id,
        });

      if (inserted.length === 0) {
        return {
          duplicate: true,
        };
      }
    }

    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.paystackReference, reference))
      .limit(1);

    if (!payment) {
      throw new HttpError(
        404,
        "Payment reference was not found.",
      );
    }

    const [order] = await tx
      .select()
      .from(orders)
      .where(eq(orders.id, payment.orderId))
      .limit(1);

    if (!order) {
      throw new HttpError(
        404,
        "Order was not found.",
      );
    }

    // Confirm that the verified amount matches both records.
    if (
      Number(transaction.amount) !== order.totalPesewas ||
      Number(transaction.amount) !== payment.amountPesewas
    ) {
      throw new HttpError(
        400,
        "The verified payment amount does not match the order total.",
      );
    }

    if (order.reference !== reference) {
      throw new HttpError(
        400,
        "Payment reference does not match the order.",
      );
    }

    // Already paid or moved into fulfilment.
    if (
      order.status === "paid" ||
      ["processing", "shipped", "fulfilled"].includes(order.status)
    ) {
      return {
        duplicate: true,
        orderNumber: order.orderNumber,
      };
    }

    /*
     * Handle a late payment.
     *
     * If the stock reservation expired and the customer paid afterwards,
     * record the successful payment but flag the order for administrator
     * review before fulfilment.
     */
    if (
      ["cancelled", "failed"].includes(order.status)
    ) {
      const [latePaidOrder] = await tx
        .update(orders)
        .set({
          status: "paid",
          inventoryReviewRequired: true,
          paidAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(orders.id, order.id),
            eq(orders.status, order.status),
          ),
        )
        .returning({
          id: orders.id,
          orderNumber: orders.orderNumber,
        });

      if (!latePaidOrder) {
        return {
          duplicate: true,
          orderNumber: order.orderNumber,
        };
      }

      await tx
        .update(payments)
        .set({
          status: "success",
          transactionId: String(transaction.id),
          channel: transaction.channel || null,
          gatewayResponse: transaction,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, payment.id));

      const notificationSettings = (
        await getStoreNotificationSettings(tx)
      ).notificationSettings;

      if (notificationSettings.successfulPayments) {
        await createAdminNotification(tx, {
          type: "successful_payment",
          title: "Payment successful",
          message: `Payment received for order ${order.orderNumber}.`,
          targetUrl: `/admin/orders/${order.id}`,
          entityId: order.id,
          dedupeKey: `successful_payment:${order.id}`,
        });
      }

      return {
        duplicate: false,
        orderNumber: order.orderNumber,
        orderId: order.id,
        inventoryReviewRequired: true,
      };
    }

    if (order.status !== "pending") {
      throw new HttpError(
        409,
        "This order is not in a payable state.",
      );
    }

    // Atomically claim the pending order as paid.
    const [claimedOrder] = await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.id, order.id),
          eq(orders.status, "pending"),
        ),
      )
      .returning({
        id: orders.id,
        orderNumber: orders.orderNumber,
      });

    if (!claimedOrder) {
      return {
        duplicate: true,
        orderNumber: order.orderNumber,
      };
    }

    // Update the payment record with verified Paystack details.
    await tx
      .update(payments)
      .set({
        status: "success",
        transactionId: String(transaction.id),
        channel: transaction.channel || null,
        gatewayResponse: transaction,
        updatedAt: new Date(),
      })
      .where(eq(payments.id, payment.id));

    // Create the successful-payment notification only after
    // this transaction has successfully claimed the order as paid.
    const notificationSettings = (
      await getStoreNotificationSettings(tx)
    ).notificationSettings;

    if (notificationSettings.successfulPayments) {
      await createAdminNotification(tx, {
        type: "successful_payment",
        title: "Payment successful",
        message: `Payment received for order ${order.orderNumber}.`,
        targetUrl: `/admin/orders/${order.id}`,
        entityId: order.id,
        dedupeKey: `successful_payment:${order.id}`,
      });
    }

    return {
      duplicate: false,
      orderNumber: order.orderNumber,
      orderId: order.id,
      inventoryReviewRequired: false,
    };
  });
}

/**
 * Find and release expired pending stock reservations.
 */
export async function expirePendingReservations() {
  const expired = await db
    .select({
      id: orders.id,
    })
    .from(orders)
    .where(
      and(
        eq(orders.status, "pending"),
        lt(orders.reservationExpiresAt, new Date()),
      ),
    );

  for (const order of expired) {
    await releaseOrderReservation(order.id, "cancelled");
  }

  return expired.length;
}