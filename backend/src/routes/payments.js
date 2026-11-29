
import { Router } from "express";
import { eq } from "drizzle-orm";

import { db, schema } from "../db/index.js";

import {
  applyVerifiedPayment,
  releaseOrderReservation,
} from "../services/orders.js";

import {
  isValidWebhookSignature,
  verifyTransaction,
} from "../services/paystack.js";

import { sendOrderPaidEmail } from "../services/email.js";
import { HttpError } from "../utils/httpError.js";

const router = Router();

const { orders, payments, webhookEvents } = schema;

const PENDING_STATUSES = new Set([
  "pending",
  "ongoing",
  "pay_offline",
  "send_otp",
  "processing",
]);

const FAILED_STATUSES = new Set([
  "failed",
  "abandoned",
]);

/**
 * Retrieve the payment and its associated order.
 */
async function getPaymentAndOrder(reference) {
  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.paystackReference, reference))
    .limit(1);

  if (!payment) {
    throw new HttpError(404, "Payment reference was not found.");
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, payment.orderId))
    .limit(1);

  if (!order) {
    throw new HttpError(404, "Order was not found.");
  }

  return { payment, order };
}

/**
 * Record a failed Paystack webhook event.
 */
async function recordFailedWebhook(eventKey, eventType) {
  if (!eventKey) return;

  await db
    .insert(webhookEvents)
    .values({
      eventKey,
      eventType,
    })
    .onConflictDoNothing();
}

/**
 * Attempt receipt delivery independently of payment confirmation.
 *
 * A receipt failure must never reverse a successful payment.
 */
async function attemptOrderReceipt(order, inventoryReviewRequired) {
  try {
    const result = await sendOrderPaidEmail({
      email: order.customerEmail,
      name: order.customerName,
      orderNumber: order.orderNumber,
      amountPesewas: order.totalPesewas,
      inventoryReviewRequired,
    });

    if (result?.alreadySent) {
      console.log(
        `Receipt already recorded as sent for order ${order.orderNumber}.`,
      );
    } else if (result?.sent) {
      console.log(
        `Receipt successfully submitted for order ${order.orderNumber}.`,
      );
    }

    return result;
  } catch (error) {
    console.error(
      `Payment succeeded, but receipt delivery failed for order ${order.orderNumber}:`,
      error.message,
    );

    // Do not throw here. Payment confirmation must remain successful.
    return {
      sent: false,
      failed: true,
      error: error.message,
      orderNumber: order.orderNumber,
    };
  }
}

/**
 * Verify a Paystack payment and update the order only when
 * Paystack confirms the transaction.
 */
async function verifyAndApply(
  reference,
  eventKey = null,
  eventType = "charge.success",
) {
  const { order } = await getPaymentAndOrder(reference);

  // Always verify directly with Paystack.
  const transaction = await verifyTransaction(reference);

  if (transaction.reference && transaction.reference !== reference) {
    throw new HttpError(
      400,
      "The verified Paystack reference does not match this order.",
    );
  }

  const transactionStatus = String(
    transaction.status || "",
  ).toLowerCase();

  // Successful payment.
  if (transactionStatus === "success") {
    const result = await applyVerifiedPayment(
      transaction,
      eventKey,
      eventType,
    );

    /*
     * Attempt receipt delivery even when the payment is already marked
     * as paid. This allows a failed earlier receipt to be recovered
     * during a later verification.
     *
     * email.js checks the receipt tracking record and avoids sending
     * another receipt when its status is already "sent".
     */
    const [currentOrder] = await db
      .select()
      .from(orders)
      .where(eq(orders.id, order.id))
      .limit(1);

    if (
      currentOrder &&
      ["paid", "processing", "shipped", "fulfilled"].includes(
        currentOrder.status,
      )
    ) {
      await attemptOrderReceipt(
        currentOrder,
        result.inventoryReviewRequired === true ||
          currentOrder.inventoryReviewRequired === true,
      );
    }

    return {
      status: "success",
      orderNumber: order.orderNumber,
      receiptAttempted: true,
    };
  }

  // Payment is still being processed.
  if (
    PENDING_STATUSES.has(transactionStatus) ||
    !FAILED_STATUSES.has(transactionStatus)
  ) {
    return {
      status: "pending",
      orderNumber: order.orderNumber,
      message:
        "Your Mobile Money payment is still being processed. Please check your phone.",
    };
  }

  // Paystack confirmed a failed or abandoned payment.
  await recordFailedWebhook(eventKey, eventType);

  await releaseOrderReservation(order.id, "failed");

  return {
    status: "failed",
    orderNumber: order.orderNumber,
    message:
      "The Mobile Money payment was not completed.",
  };
}

/**
 * Frontend payment verification endpoint.
 *
 * GET /api/payments/verify/:reference
 */
router.get("/verify/:reference", async (req, res, next) => {
  try {
    const reference = String(req.params.reference || "");

    if (!/^PZ[a-f0-9]{32}$/i.test(reference)) {
      throw new HttpError(400, "Invalid payment reference.");
    }

    const result = await verifyAndApply(reference);

    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
});

/**
 * Paystack webhook endpoint.
 *
 * The raw request body must be mounted before express.json()
 * in the main Express application.
 */
export const webhookRouter = Router();

webhookRouter.post("/", async (req, res) => {
  try {
    const signature = req.headers["x-paystack-signature"];
    const rawBody = req.body;

    if (
      !Buffer.isBuffer(rawBody) ||
      !isValidWebhookSignature(rawBody, signature)
    ) {
      return res.status(401).json({
        error: "Invalid webhook signature.",
      });
    }

    let event;

    try {
      event = JSON.parse(rawBody.toString("utf8"));
    } catch {
      return res.status(400).json({
        error: "Invalid webhook payload.",
      });
    }

    const reference = event?.data?.reference;

    if (
      !reference ||
      !["charge.success", "charge.failed"].includes(event.event)
    ) {
      return res.status(200).json({
        received: true,
        ignored: true,
      });
    }

    const eventKey = [
      event.event,
      reference,
      event?.data?.id || "no-id",
    ].join(":");

    const result = await verifyAndApply(
      reference,
      eventKey,
      event.event,
    );

    return res.status(200).json({
      received: true,
      status: result.status,
    });
  } catch (error) {
    console.error(
      "Paystack webhook processing error:",
      error.message,
    );

    return res.status(
      error.status && error.status < 500
        ? error.status
        : 500,
    ).json({
      error: "Webhook processing failed.",
    });
  }
});

export default router;
