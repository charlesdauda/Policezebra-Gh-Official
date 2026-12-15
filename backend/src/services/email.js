import { Resend } from "resend";
import { and, eq, inArray, sql } from "drizzle-orm";

import { env } from "../config/env.js";
import { db, schema } from "../db/index.js";

const {
  orders,
  orderItems,
  payments,
  manualPaymentConfirmations,
  orderReceiptEmails,
} = schema;

const resend = env.RESEND_API_KEY
  ? new Resend(env.RESEND_API_KEY)
  : null;

const BRAND = {
  name: "POLICE ZEBRA",
  navy: "#0B294D",
  blue: "#2F80ED",
  black: "#080808",
  grey: "#5F6B7A",
  steel: "#5B7089",
  sky: "#9DB7D9",
  soft: "#C9D6E8",
  tint: "#EFF4FB",
  border: "#DCE5F2",
  page: "#EEF1F6",
};

const FONT = "Barlow,Arial,Helvetica,sans-serif";

// Shared email UI pieces (markup only)
const UI = {
  label: `font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:${BRAND.steel};`,
  title: `margin:0 0 14px;font-size:18px;font-weight:700;letter-spacing:0.01em;text-transform:uppercase;color:${BRAND.navy};`,
  box: "",
};

// Blue header with the headline inside it
const brandHeader = ({
  date = "",
  badge = "",
  title = "",
  intro = "",
} = {}) => `
          <tr>
            <td bgcolor="#0B294D" style="background:#0B294D;padding:30px 30px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td valign="top" style="font-size:15px;font-weight:700;letter-spacing:0.18em;color:#ffffff;">
                    POLICE ZEBRA
                    <div style="margin-top:6px;font-size:10px;font-weight:500;letter-spacing:0.14em;color:${BRAND.sky};">
                      STYLE. CONFIDENCE. IDENTITY.
                    </div>
                  </td>
                  <td align="right" valign="top" style="font-size:12px;line-height:1.5;color:${BRAND.sky};">
                    ${date}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td bgcolor="#0B294D" style="background:#0B294D;padding:34px 30px 40px;">
              <span style="font-size:12px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:${BRAND.sky};">${badge}</span>

              <h1 style="margin:18px 0 12px;font-size:32px;line-height:1.15;
                text-transform:uppercase;letter-spacing:0.01em;
                color:#ffffff;font-weight:700;">
                ${title}
              </h1>

              <p style="margin:0;font-size:15px;line-height:1.7;color:${BRAND.soft};">
                ${intro}
              </p>
            </td>
          </tr>`;

// Blue footer
const brandFooter = (
  extra = "",
  message = "Thank you for choosing Police Zebra. We appreciate your order."
) => `
          <tr>
            <td bgcolor="#0B294D" style="background:#0B294D;padding:30px;text-align:center;">
              <div style="font-size:15px;font-weight:700;letter-spacing:0.18em;color:#ffffff;">
                POLICE ZEBRA
              </div>
              <p style="margin:10px 0 0;font-size:13px;line-height:1.7;color:${BRAND.soft};">
                ${message}
              </p>
              <div style="margin-top:14px;font-size:10px;font-weight:500;letter-spacing:0.14em;color:${BRAND.sky};">
                STYLE. CONFIDENCE. IDENTITY.
              </div>
              ${extra}
            </td>
          </tr>`;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}

function money(amountPesewas) {
  return `GH₵${(Number(amountPesewas || 0) / 100).toFixed(2)}`;
}

export async function sendNewOrderNotificationEmail({ order, items }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !resend) {
    throw new Error(
      "New order email configuration is incomplete. Check RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  if (!env.STORE_ORDER_NOTIFICATION_EMAIL) {
    throw new Error(
      "STORE_ORDER_NOTIFICATION_EMAIL is required to send new order alerts.",
    );
  }

  const itemRows = items.map((item) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid ${BRAND.border};font-size:14px;color:${BRAND.black};">
        <strong>${escapeHtml(item.productName)}</strong><br>
        <span style="font-size:12px;color:${BRAND.grey};">
          ${escapeHtml(item.color)} / ${escapeHtml(item.size)} / Qty ${Number(item.quantity)}
        </span>
      </td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid ${BRAND.border};font-size:14px;font-weight:600;color:${BRAND.black};white-space:nowrap;">
        ${money(item.totalPricePesewas)}
      </td>
    </tr>
  `).join("");

  const orderUrl = new URL(
    `/admin/orders/${encodeURIComponent(order.id)}`,
    env.FRONTEND_URL,
  ).toString();
  const recipientEmail = env.STORE_ORDER_NOTIFICATION_EMAIL;
  const senderAddress = env.EMAIL_FROM.match(/<([^>]+)>/)?.[1] || env.EMAIL_FROM;

  if (
    senderAddress.toLowerCase() === "onboarding@resend.dev" &&
    recipientEmail.toLowerCase() !== env.RESEND_TEST_EMAIL?.toLowerCase()
  ) {
    throw new Error(
      "Resend's onboarding sender only delivers to RESEND_TEST_EMAIL. Use a sender address on a domain verified in Resend for store order alerts.",
    );
  }

  const result = await resend.emails.send({
    from: env.EMAIL_FROM,
    to: recipientEmail,
    replyTo: order.customerEmail,
    subject: `New Police Zebra order ${order.orderNumber}`,
    text: [
      `New order received: ${order.orderNumber}`,
      `Customer: ${order.customerName}`,
      `Email: ${order.customerEmail}`,
      `Phone: ${order.customerPhone}`,
      `Delivery address: ${order.deliveryAddress}, ${order.city}, ${order.region}`,
      "",
      ...items.map(
        (item) =>
          `${item.productName} (${item.color}, ${item.size}) x${item.quantity}: ${money(item.totalPricePesewas)}`,
      ),
      "",
      `Total: ${money(order.totalPesewas)}`,
      `View order: ${orderUrl}`,
    ].join("\n"),
    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
        <body style="margin:0;padding:24px;background:${BRAND.page};font-family:${FONT};color:${BRAND.black};">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;margin:0 auto;background:#ffffff;border-radius:8px;overflow:hidden;">
            ${brandHeader({
              date: escapeHtml(formatDate(order.createdAt)),
              badge: "New order",
              title: "An order has been placed",
              intro: `Order ${escapeHtml(order.orderNumber)} is awaiting review.`,
            })}
            <tr>
              <td style="padding:24px 30px;">
                <h2 style="${UI.title}">Customer details</h2>
                <p style="font-size:14px;line-height:1.8;color:${BRAND.grey};">
                  <strong>${escapeHtml(order.customerName)}</strong><br>
                  ${escapeHtml(order.customerEmail)}<br>
                  ${escapeHtml(order.customerPhone)}<br>
                  ${escapeHtml(order.deliveryAddress)}<br>
                  ${escapeHtml(order.city)}, ${escapeHtml(order.region)}
                </p>
                <h2 style="${UI.title};margin-top:24px;">Order items</h2>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  ${itemRows}
                  <tr>
                    <td style="padding:12px 0;font-size:13px;color:${BRAND.grey};">Subtotal</td>
                    <td align="right" style="padding:12px 0;font-size:13px;">${money(order.subtotalPesewas)}</td>
                  </tr>
                  <tr>
                    <td style="padding:8px 0;font-size:13px;color:${BRAND.grey};">Delivery fee</td>
                    <td align="right" style="padding:8px 0;font-size:13px;">${money(order.deliveryFeePesewas)}</td>
                  </tr>
                  <tr>
                    <td style="padding:14px 0;border-top:1px solid ${BRAND.border};font-size:15px;font-weight:700;color:${BRAND.navy};">Total</td>
                    <td align="right" style="padding:14px 0;border-top:1px solid ${BRAND.border};font-size:15px;font-weight:700;color:${BRAND.navy};">${money(order.totalPesewas)}</td>
                  </tr>
                </table>
                <p style="margin:24px 0 0;">
                  <a href="${escapeHtml(orderUrl)}" style="display:inline-block;padding:12px 18px;border-radius:4px;background:${BRAND.navy};color:#ffffff;text-decoration:none;font-size:13px;font-weight:700;">Review order</a>
                </p>
              </td>
            </tr>
            ${brandFooter("", "A new Police Zebra order is ready for review.")}
          </table>
        </body>
      </html>
    `,
  });

  if (result.error) {
    throw new Error(
      result.error.message || "Resend could not send the new order alert.",
    );
  }

  if (!result.data?.id) {
    throw new Error("Resend did not return an ID for the new order alert.");
  }

  return {
    sent: true,
    id: result.data.id,
    recipientEmail,
  };
}

function formatDate(value) {
  if (!value) return "Pending";

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Africa/Accra",
  }).format(new Date(value));
}

function renderItems(items) {
  return items.map((item) => `
    <tr>
      <td style="padding:16px 0;border-bottom:1px solid ${BRAND.border};">
        <div style="font-size:15px;font-weight:700;color:${BRAND.black};">
          ${escapeHtml(item.productName)}
        </div>
        <div style="font-size:12px;color:${BRAND.grey};margin-top:5px;">
          Colour: ${escapeHtml(item.color)} &nbsp; | &nbsp;
          Size: ${escapeHtml(item.size)} &nbsp; | &nbsp;
          Qty: ${Number(item.quantity)}
        </div>
      </td>
      <td align="right" valign="middle"
        style="padding:16px 0;border-bottom:1px solid ${BRAND.border};
        font-size:15px;font-weight:700;color:${BRAND.navy};white-space:nowrap;">
        ${money(item.totalPricePesewas)}
      </td>
    </tr>
  `).join("");
}

function buildReceiptHtml({
  order,
  items,
  payment,
  inventoryReviewRequired,
  manualPayment = false,
}) {
  const customerName = escapeHtml(order.customerName);
  const orderNumber = escapeHtml(order.orderNumber);
  const paymentReference = escapeHtml(order.reference);

  const itemRows = renderItems(items);

  const inventoryNotice = inventoryReviewRequired
    ? `
      <div style="padding:16px;border:1px solid #F5D78A;background:#FFF8E1;
        border-radius:8px;">
        <strong style="font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#B45309;">Order review in progress</strong>
        <p style="margin:8px 0 0;font-size:13px;line-height:1.6;color:#B45309;">
          Your payment was received after the original stock reservation expired.
          Our team needs to review inventory availability before fulfilment.
          We will contact you if there is any issue.
        </p>
      </div>
    `
    : "";

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Police Zebra Order Receipt</title>
</head>

<body style="margin:0;padding:0;background:${BRAND.page};
  font-family:${FONT};color:${BRAND.black};">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
    style="background:#EEF1F6;padding:30px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
          style="max-width:620px;background:#ffffff;border-radius:10px;overflow:hidden;">

          <!-- Brand header -->
          ${brandHeader({
            date: escapeHtml(formatDate(order.createdAt)),
            badge: "Payment confirmed",
            title: `Thank you, ${customerName}.`,
            intro: `${manualPayment
              ? "Your payment has been confirmed by the Police Zebra team."
              : "Your payment has been successfully verified."}
                Your Police Zebra order is confirmed.
                Keep this email as your order receipt.`,
          })}

          <!-- Order reference -->
          <tr>
            <td style="padding:30px 30px 25px;">

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0">
                <tr>
                  <td style="padding:0;">
                    <div style="${UI.label}">
                      Order number
                    </div>
                    <div style="margin-top:7px;font-size:22px;
                      font-weight:700;color:${BRAND.navy};">
                      ${orderNumber}
                    </div>
                    <div style="margin-top:12px;font-size:12px;
                      color:${BRAND.grey};">
                      Order date: ${escapeHtml(formatDate(order.createdAt))}
                    </div>
                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Items -->
          <tr>
            <td style="padding:5px 30px 25px;">

              <h2 style="${UI.title}">
                Your order
              </h2>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="border-top:1px solid ${BRAND.border};">
                ${itemRows}
              </table>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="margin-top:16px;">

                <tr>
                  <td style="padding:7px 0;font-size:14px;color:${BRAND.grey};">
                    Subtotal
                  </td>
                  <td align="right" style="padding:7px 0;font-size:14px;
                    color:${BRAND.black};">
                    ${money(order.subtotalPesewas)}
                  </td>
                </tr>

                <tr>
                  <td style="padding:7px 0;font-size:14px;color:${BRAND.grey};">
                    Delivery fee
                  </td>
                  <td align="right" style="padding:7px 0;font-size:14px;
                    color:${BRAND.black};">
                    ${money(order.deliveryFeePesewas)}
                  </td>
                </tr>

                <tr>
                  <td colspan="2" style="padding-top:8px;
                    border-top:1px solid ${BRAND.border};"></td>
                </tr>

                <tr>
                  <td style="padding:8px 0;${UI.label}">
                    Total paid
                  </td>
                  <td align="right" style="padding:8px 0;font-size:30px;
                    font-weight:700;color:${BRAND.navy};">
                    ${money(order.totalPesewas)}
                  </td>
                </tr>

              </table>

            </td>
          </tr>

          <!-- Payment details -->
          <tr>
            <td style="padding:5px 30px 25px;">

              <h2 style="${UI.title}">
                Payment details
              </h2>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="border-top:1px solid ${BRAND.border};">

                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid ${BRAND.border};
                    ${UI.label}">
                    Payment method
                  </td>
                  <td align="right" style="padding:14px 0;
                    border-bottom:1px solid ${BRAND.border};font-size:13px;
                    font-weight:600;color:${BRAND.black};">
                    ${escapeHtml(
                      manualPayment
                        ? "Manual payment (confirmed by Police Zebra)"
                        : payment?.channel || "Mobile Money"
                    )}
                  </td>
                </tr>

                <tr>
                  <td style="padding:14px 0;border-bottom:1px solid ${BRAND.border};
                    ${UI.label}">
                    Payment status
                  </td>
                  <td align="right" style="padding:14px 0;border-bottom:1px solid ${BRAND.border};">
                    <span style="font-size:14px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#00A000;">Paid</span>
                  </td>
                </tr>

                ${!manualPayment ? `
                  <tr>
                    <td style="padding:14px 0;border-bottom:1px solid ${BRAND.border};${UI.label}">
                      Paystack reference
                    </td>
                    <td align="right" style="padding:14px 0;border-bottom:1px solid ${BRAND.border};font-size:12px;
                      font-weight:600;color:${BRAND.black};
                      font-family:Consolas,Menlo,monospace;word-break:break-all;">
                      ${paymentReference}
                    </td>
                  </tr>
                ` : ""}

              </table>

            </td>
          </tr>

          <!-- Delivery details -->
          <tr>
            <td style="padding:5px 30px 25px;">

              <h2 style="${UI.title}">
                Delivery details
              </h2>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="border-top:1px solid ${BRAND.border};">
                <tr>
                  <td style="padding:16px 0 0;">

                    <div style="font-size:14px;line-height:1.8;color:${BRAND.grey};">
                      <strong style="color:${BRAND.black};">
                        ${customerName}
                      </strong><br>
                      ${escapeHtml(order.customerPhone)}<br>
                      ${escapeHtml(order.deliveryAddress)}<br>
                      ${escapeHtml(order.city)}, ${escapeHtml(order.region)}
                    </div>

                    ${order.deliveryInstructions ? `
                      <p style="margin:12px 0 0;font-size:13px;color:${BRAND.grey};
                        line-height:1.6;">
                        <strong style="color:${BRAND.black};">Delivery instructions:</strong>
                        ${escapeHtml(order.deliveryInstructions)}
                      </p>
                    ` : ""}

                    ${order.googleMapsLink ? `
                      <p style="margin:12px 0 0;">
                        <a href="${escapeHtml(order.googleMapsLink)}"
                          style="font-size:12px;font-weight:600;letter-spacing:0.06em;
                          text-transform:uppercase;color:${BRAND.blue};
                          text-decoration:none;border-bottom:1px solid ${BRAND.blue};">
                          View delivery location
                        </a>
                      </p>
                    ` : ""}

                  </td>
                </tr>
              </table>

            </td>
          </tr>

          <!-- Inventory notice -->
          ${inventoryNotice ? `
            <tr>
              <td style="padding:0 30px 25px;">
                ${inventoryNotice}
              </td>
            </tr>
          ` : ""}

          <!-- Footer -->
          ${brandFooter(`
              ${manualPayment ? `
                <p style="margin:16px 0 0;font-size:13px;color:${BRAND.soft};">
                  Police Zebra contact: <strong style="color:#ffffff;">+233 55 985 7144</strong>
                </p>
              ` : ""}

              <p style="margin:16px 0 0;font-size:11px;color:${BRAND.sky};">
                This is an automated order confirmation and payment receipt.
              </p>
          `)}

        </table>

      </td>
    </tr>
  </table>
</body>
</html>
`;
}

function buildReceiptText({ order, items, payment, manualPayment = false }) {
  const lines = items.map((item) =>
    `${item.productName} | ${item.color} | ${item.size} | Qty: ${item.quantity} | ${money(item.totalPricePesewas)}`,
  );

  return [
    "POLICE ZEBRA",
    "PAYMENT CONFIRMED",
    "",
    `Thank you, ${order.customerName}.`,
    manualPayment
      ? "Your payment has been confirmed by the Police Zebra team."
      : "Your payment has been verified and your order is confirmed.",
    "",
    `Order number: ${order.orderNumber}`,
    `Order date: ${formatDate(order.createdAt)}`,
    "",
    "YOUR ORDER",
    ...lines,
    "",
    `Subtotal: ${money(order.subtotalPesewas)}`,
    `Delivery fee: ${money(order.deliveryFeePesewas)}`,
    `Total paid: ${money(order.totalPesewas)}`,
    "",
    "PAYMENT DETAILS",
    `Payment method: ${
      manualPayment
        ? "Manual payment (confirmed by Police Zebra)"
        : payment?.channel || "Mobile Money"
    }`,
    "Payment status: PAID",
    ...(manualPayment ? [] : [`Paystack reference: ${order.reference}`]),
    ...(manualPayment ? ["Police Zebra contact: +233 55 985 7144"] : []),
    "",
    "DELIVERY DETAILS",
    order.customerName,
    order.customerPhone,
    order.deliveryAddress,
    `${order.city}, ${order.region}`,
    "",
    "Thank you for choosing Police Zebra.",
    "STYLE. CONFIDENCE. IDENTITY.",
  ].join("\n");
}

/**
 * Send the official Police Zebra order confirmation and payment receipt.
 *
 * This function is called only after the backend verifies payment
 * successfully with Paystack.
 */
export async function sendOrderPaidEmail({
  email,
  name,
  orderNumber,
  amountPesewas,
  inventoryReviewRequired = false,
}) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !resend) {
    throw new Error(
      "Receipt email configuration is incomplete. Check RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  if (!email || !orderNumber) {
    throw new Error(
      "Customer email and order number are required.",
    );
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    throw new Error(
      `Cannot send receipt: order ${orderNumber} was not found.`,
    );
  }

  const recipientEmail = order.customerEmail.trim().toLowerCase();

  if (recipientEmail !== email.trim().toLowerCase()) {
    throw new Error(
      "Receipt email does not match the email saved on the order.",
    );
  }

  if (
    amountPesewas !== undefined &&
    Number(amountPesewas) !== order.totalPesewas
  ) {
    throw new Error(
      "Receipt amount does not match the saved order total.",
    );
  }

  if (order.status !== "paid" &&
      !["processing", "shipped", "fulfilled"].includes(order.status)) {
    throw new Error(
      "Cannot send a payment receipt for an order that is not paid.",
    );
  }

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  if (items.length === 0) {
    throw new Error(
      `Cannot send receipt: order ${orderNumber} has no saved items.`,
    );
  }

  const [payment] = await db
    .select()
    .from(payments)
    .where(eq(payments.orderId, order.id))
    .limit(1);

  if (!payment || payment.status !== "success") {
    throw new Error(
      "Cannot send receipt: verified successful payment record was not found.",
    );
  }

  // Create or retrieve the payment receipt tracking record.
  await db
    .insert(orderReceiptEmails)
    .values({
      orderId: order.id,
      emailType: "payment_receipt",
      recipientEmail,
      status: "pending",
    })
    .onConflictDoNothing({
      target: [
        orderReceiptEmails.orderId,
        orderReceiptEmails.emailType,
      ],
    });

  const [receipt] = await db
    .select()
    .from(orderReceiptEmails)
    .where(
      and(
        eq(orderReceiptEmails.orderId, order.id),
        eq(orderReceiptEmails.emailType, "payment_receipt"),
      ),
    )
    .limit(1);

  if (!receipt) {
    throw new Error(
      "Could not create or retrieve the receipt tracking record.",
    );
  }

  // Atomically claim the receipt so concurrent requests
  // cannot send the same email simultaneously.
  const [claimedReceipt] = await db
    .update(orderReceiptEmails)
    .set({
      status: "sending",
      attempts: sql`${orderReceiptEmails.attempts} + 1`,
      recipientEmail,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(orderReceiptEmails.id, receipt.id),
        inArray(orderReceiptEmails.status, ["pending", "failed"]),
      ),
    )
    .returning({
      id: orderReceiptEmails.id,
    });

  // Another request may already have claimed or sent this receipt.
  if (!claimedReceipt) {
    const [currentReceipt] = await db
      .select()
      .from(orderReceiptEmails)
      .where(eq(orderReceiptEmails.id, receipt.id))
      .limit(1);

    if (currentReceipt?.status === "sent") {
      return {
        sent: true,
        alreadySent: true,
        id: currentReceipt.resendEmailId,
        orderNumber,
      };
    }

    return {
      sent: false,
      alreadyInProgress: currentReceipt?.status === "sending",
      orderNumber,
    };
  }

  const receiptData = {
    order,
    items,
    payment,
    inventoryReviewRequired:
      inventoryReviewRequired ||
      order.inventoryReviewRequired,
  };

  let result;

  // First, ask Resend to send the email.
  try {
    result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Your Police Zebra order ${order.orderNumber} is confirmed`,
      html: buildReceiptHtml(receiptData),
      text: buildReceiptText(receiptData),
    });
  } catch (error) {
    // A network or unexpected error may occur after Resend
    // has already accepted the email. Keep the status as sending.
    const errorMessage =
      error?.message || "Unknown receipt email error.";

    await db
      .update(orderReceiptEmails)
      .set({
        lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    console.error(
      `Police Zebra receipt outcome is uncertain. Order: ${orderNumber}. Reason: ${errorMessage}`,
    );

    throw new Error(
      "The email sending outcome is uncertain. Check Resend before retrying.",
    );
  }

  // A returned 4xx error is a definite API rejection.
  if (result.error) {
    const errorMessage =
      result.error.message || "Resend could not send the order receipt.";

    const statusCode = Number(result.error.statusCode);

    if (statusCode >= 400 && statusCode < 500) {
      await db
        .update(orderReceiptEmails)
        .set({
          status: "failed",
          lastError: errorMessage.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    } else {
      // A server-side or unclassified error may have an uncertain outcome.
      await db
        .update(orderReceiptEmails)
        .set({
          lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    }

    throw new Error(errorMessage);
  }

  // Without a Resend ID, we cannot safely establish acceptance.
  if (!result.data?.id) {
    await db
      .update(orderReceiptEmails)
      .set({
        lastError:
          "Uncertain sending outcome: Resend returned no email ID. Sending outcome is uncertain.",
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(
      "Resend returned no email ID. Check Resend before retrying.",
    );
  }

  // Only mark the email as sent after Resend returns an ID.
  // This update is deliberately outside the sending catch block.
  await db
    .update(orderReceiptEmails)
    .set({
      status: "sent",
      resendEmailId: result.data.id,
      lastError: null,
      sentAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(orderReceiptEmails.id, receipt.id));

  console.log(
    `Police Zebra receipt submitted successfully. Order: ${orderNumber}, Recipient: ${recipientEmail}, Resend ID: ${result.data.id}`,
  );

  return {
    sent: true,
    id: result.data.id,
    orderNumber,
  };
}

export async function sendOrderApprovalEmail({ orderNumber }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !resend) {
    throw new Error(
      "Email configuration is incomplete. Check RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  if (!orderNumber) {
    throw new Error("Order number is required.");
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    throw new Error(`Order ${orderNumber} was not found.`);
  }

  if (!order.approvedAt || !order.approvedBy) {
    throw new Error(
      "Cannot send approval email: the order has not been approved.",
    );
  }

  if (order.paymentStatus !== "pending") {
    throw new Error(
      "Cannot send approval email: the order is not awaiting payment.",
    );
  }

  const recipientEmail = order.customerEmail.trim().toLowerCase();

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  if (items.length === 0) {
    throw new Error("Cannot send approval email: the order has no items.");
  }

  const itemRows = renderItems(items);

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Police Zebra Order Approved</title>
    </head>
    <body style="margin:0;padding:0;background:${BRAND.page};
      font-family:${FONT};color:${BRAND.black};">

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
        style="background:#EEF1F6;padding:30px 12px;">
        <tr>
          <td align="center">

      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
        style="max-width:620px;background:#ffffff;border-radius:10px;overflow:hidden;">

        ${brandHeader({
          date: escapeHtml(formatDate(order.createdAt)),
          badge: "Order approved",
          title: `Good news, ${escapeHtml(order.customerName)}!`,
          intro: `Your Police Zebra order has been reviewed and approved.
              Our team will contact you shortly to arrange payment and delivery.
              Your order is approved but has not yet been paid for.`,
        })}

        <tr>
          <td style="padding:30px 30px 25px;">
            <table role="presentation" width="100%" cellspacing="0"
              cellpadding="0">
              <tr>
                <td style="padding:0;">
                  <div style="${UI.label}">
                    Order number
                  </div>
                  <div style="margin-top:7px;font-size:22px;font-weight:700;color:${BRAND.navy};">
                    ${escapeHtml(order.orderNumber)}
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:5px 30px 25px;">
            <h2 style="${UI.title}">Your order</h2>

            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
              style="border-top:1px solid ${BRAND.border};">
              ${itemRows}
            </table>

            <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
              style="margin-top:16px;">
              <tr>
                <td style="padding:7px 0;font-size:14px;color:${BRAND.grey};">Subtotal</td>
                <td align="right" style="font-size:14px;color:${BRAND.black};">${money(order.subtotalPesewas)}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;font-size:14px;color:${BRAND.grey};">Delivery fee</td>
                <td align="right" style="font-size:14px;color:${BRAND.black};">${money(order.deliveryFeePesewas)}</td>
              </tr>
              <tr>
                <td style="padding:12px 0;border-top:1px solid ${BRAND.border};${UI.label}">
                  Total due
                </td>
                <td align="right" style="padding:12px 0;border-top:1px solid ${BRAND.border};
                  font-size:30px;font-weight:700;color:${BRAND.navy};">
                  ${money(order.totalPesewas)}
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:5px 30px 30px;">
            <table role="presentation" width="100%" cellspacing="0"
              cellpadding="0" style="border-top:1px solid ${BRAND.border};">
              <tr>
                <td style="padding:20px 0 0;">
                  <h2 style="${UI.title}">
                    What happens next?
                  </h2>

                  <p style="margin:0;font-size:14px;line-height:1.7;color:${BRAND.grey};">
                    A member of the Police Zebra team will contact you using the
                    phone number provided with your order to arrange payment and delivery.
                    No payment has been collected yet.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        ${brandFooter("", "Thank you for choosing Police Zebra.")}

      </table>

          </td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const textBody = [
    "POLICE ZEBRA",
    "ORDER APPROVED",
    "",
    `Hello ${order.customerName},`,
    "Your order has been reviewed and approved.",
    "The Police Zebra team will contact you shortly using the phone number provided with your order to arrange payment and delivery.",
    "",
    `Order number: ${order.orderNumber}`,
    "",
    "YOUR ORDER",
    ...items.map((item) =>
      `${item.productName} | ${item.color} | ${item.size} | Qty: ${item.quantity} | ${money(item.totalPricePesewas)}`
    ),
    "",
    `Subtotal: ${money(order.subtotalPesewas)}`,
    `Delivery fee: ${money(order.deliveryFeePesewas)}`,
    `TOTAL DUE: ${money(order.totalPesewas)}`,
    "",
    "Your order has been approved but no payment has been collected yet.",
    "",
    "Thank you for choosing Police Zebra.",
  ].join("\n");

  // Create or retrieve the approval email tracking record.
  await db
    .insert(orderReceiptEmails)
    .values({
      orderId: order.id,
      emailType: "order_approval",
      recipientEmail,
      status: "pending",
    })
    .onConflictDoNothing({
      target: [
        orderReceiptEmails.orderId,
        orderReceiptEmails.emailType,
      ],
    });

  const [receipt] = await db
    .select()
    .from(orderReceiptEmails)
    .where(
      and(
        eq(orderReceiptEmails.orderId, order.id),
        eq(orderReceiptEmails.emailType, "order_approval"),
      ),
    )
    .limit(1);

  if (!receipt) {
    throw new Error("Could not retrieve the approval email tracking record.");
  }

  // Atomically claim the email to prevent concurrent duplicate sends.
  const [claimedReceipt] = await db
    .update(orderReceiptEmails)
    .set({
      status: "sending",
      attempts: sql`${orderReceiptEmails.attempts} + 1`,
      recipientEmail,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(orderReceiptEmails.id, receipt.id),
        inArray(orderReceiptEmails.status, ["pending", "failed"]),
      ),
    )
    .returning({
      id: orderReceiptEmails.id,
    });

  if (!claimedReceipt) {
    const [currentReceipt] = await db
      .select()
      .from(orderReceiptEmails)
      .where(eq(orderReceiptEmails.id, receipt.id))
      .limit(1);

    if (currentReceipt?.status === "sent") {
      return {
        sent: true,
        alreadySent: true,
        id: currentReceipt.resendEmailId,
        orderNumber,
      };
    }

    return {
      sent: false,
      alreadyInProgress: currentReceipt?.status === "sending",
      orderNumber,
    };
  }

  let result;

  // Send the approval email through Resend.
  try {
    result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Your Police Zebra order ${order.orderNumber} has been approved`,
      html,
      text: textBody,
    });
  } catch (error) {
    const errorMessage =
      error?.message || "Unknown approval email error.";

    // The request may have reached Resend even if the connection failed.
    // Keep the record as sending until the outcome is investigated.
    await db
      .update(orderReceiptEmails)
      .set({
        lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    console.error(
      `Police Zebra approval email outcome is uncertain. Order: ${orderNumber}. Reason: ${errorMessage}`,
    );

    throw new Error(
      "The approval email sending outcome is uncertain. Check Resend before retrying.",
    );
  }

  if (result.error) {
    const errorMessage =
      result.error.message || "Resend could not send the approval email.";

    const statusCode = Number(result.error.statusCode);

    if (statusCode >= 400 && statusCode < 500) {
      await db
        .update(orderReceiptEmails)
        .set({
          status: "failed",
          lastError: errorMessage.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    } else {
      await db
        .update(orderReceiptEmails)
        .set({
          lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    }

    throw new Error(errorMessage);
  }

  if (!result.data?.id) {
    await db
      .update(orderReceiptEmails)
      .set({
        lastError:
          "Uncertain sending outcome: Resend returned no email ID. Sending outcome is uncertain.",
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(
      "Resend returned no email ID. Check Resend before retrying.",
    );
  }

  // Record successful submission separately from the sending request.
  await db
    .update(orderReceiptEmails)
    .set({
      status: "sent",
      resendEmailId: result.data.id,
      lastError: null,
      sentAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(orderReceiptEmails.id, receipt.id));

  console.log(
    `Police Zebra approval email submitted. Order: ${orderNumber}, Resend ID: ${result.data.id}`,
  );

  return {
    sent: true,
    id: result.data.id,
    orderNumber,
  };
}

export async function sendOrderCancellationEmail({ orderNumber }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !resend) {
    throw new Error(
      "Email configuration is incomplete. Check RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  if (!orderNumber) {
    throw new Error("Order number is required.");
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    throw new Error(`Order ${orderNumber} was not found.`);
  }

  if (order.status !== "cancelled") {
    throw new Error(
      "Cannot send cancellation email: the order has not been cancelled.",
    );
  }

  const recipientEmail = order.customerEmail.trim().toLowerCase();
  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Police Zebra Order Cancelled</title>
    </head>
    <body style="margin:0;padding:0;background:${BRAND.page};
      font-family:${FONT};color:${BRAND.black};">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
        style="background:#EEF1F6;padding:30px 12px;">
        <tr><td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
            style="max-width:620px;background:#ffffff;border-radius:10px;overflow:hidden;">
            ${brandHeader({
              date: escapeHtml(formatDate(order.updatedAt)),
              badge: "Order cancelled",
              title: `Hello, ${escapeHtml(order.customerName)}`,
              intro: `Your Police Zebra order ${escapeHtml(order.orderNumber)} has been cancelled by our team.`,
            })}
            <tr>
              <td style="padding:30px;font-size:14px;line-height:1.7;color:${BRAND.grey};">
                If you have questions about this cancellation, please contact our team and include your order number.
              </td>
            </tr>
            ${brandFooter("", "We hope to serve you again soon.")}
          </table>
        </td></tr>
      </table>
    </body>
    </html>
  `;
  const textBody = [
    "POLICE ZEBRA",
    "ORDER CANCELLED",
    "",
    `Hello ${order.customerName},`,
    `Your Police Zebra order ${order.orderNumber} has been cancelled by our team.`,
    "",
    "If you have questions about this cancellation, please contact our team and include your order number.",
    "",
    "We hope to serve you again soon.",
  ].join("\n");

  await db
    .insert(orderReceiptEmails)
    .values({
      orderId: order.id,
      emailType: "order_cancellation",
      recipientEmail,
      status: "pending",
    })
    .onConflictDoNothing({
      target: [
        orderReceiptEmails.orderId,
        orderReceiptEmails.emailType,
      ],
    });

  const [receipt] = await db
    .select()
    .from(orderReceiptEmails)
    .where(
      and(
        eq(orderReceiptEmails.orderId, order.id),
        eq(orderReceiptEmails.emailType, "order_cancellation"),
      ),
    )
    .limit(1);

  if (!receipt) {
    throw new Error("Could not retrieve the cancellation email tracking record.");
  }

  const [claimedReceipt] = await db
    .update(orderReceiptEmails)
    .set({
      status: "sending",
      attempts: sql`${orderReceiptEmails.attempts} + 1`,
      recipientEmail,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(orderReceiptEmails.id, receipt.id),
        inArray(orderReceiptEmails.status, ["pending", "failed"]),
      ),
    )
    .returning({ id: orderReceiptEmails.id });

  if (!claimedReceipt) {
    const [currentReceipt] = await db
      .select()
      .from(orderReceiptEmails)
      .where(eq(orderReceiptEmails.id, receipt.id))
      .limit(1);

    if (currentReceipt?.status === "sent") {
      return {
        sent: true,
        alreadySent: true,
        id: currentReceipt.resendEmailId,
        orderNumber,
      };
    }

    return {
      sent: false,
      alreadyInProgress: currentReceipt?.status === "sending",
      orderNumber,
    };
  }

  let result;

  try {
    result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Your Police Zebra order ${order.orderNumber} has been cancelled`,
      html,
      text: textBody,
    });
  } catch (error) {
    const errorMessage =
      error?.message || "Unknown cancellation email error.";

    await db
      .update(orderReceiptEmails)
      .set({
        lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(
      "The cancellation email sending outcome is uncertain. Check Resend before retrying.",
    );
  }

  if (result.error) {
    const errorMessage =
      result.error.message || "Resend could not send the cancellation email.";
    const statusCode = Number(result.error.statusCode);

    await db
      .update(orderReceiptEmails)
      .set({
        ...(statusCode >= 400 && statusCode < 500
          ? { status: "failed" }
          : {}),
        lastError:
          statusCode >= 400 && statusCode < 500
            ? errorMessage.slice(0, 5000)
            : `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(errorMessage);
  }

  if (!result.data?.id) {
    await db
      .update(orderReceiptEmails)
      .set({
        lastError:
          "Uncertain sending outcome: Resend returned no email ID. Sending outcome is uncertain.",
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(
      "Resend returned no email ID. Check Resend before retrying.",
    );
  }

  await db
    .update(orderReceiptEmails)
    .set({
      status: "sent",
      resendEmailId: result.data.id,
      lastError: null,
      sentAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(orderReceiptEmails.id, receipt.id));

  console.log(
    `Police Zebra cancellation email submitted. Order: ${orderNumber}, Resend ID: ${result.data.id}`,
  );

  return {
    sent: true,
    id: result.data.id,
    orderNumber,
  };
}

export async function sendManualPaymentReceiptEmail({ orderNumber }) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !resend) {
    throw new Error(
      "Email configuration is incomplete. Check RESEND_API_KEY and EMAIL_FROM.",
    );
  }

  if (!orderNumber) {
    throw new Error("Order number is required.");
  }

  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.orderNumber, orderNumber))
    .limit(1);

  if (!order) {
    throw new Error(`Order ${orderNumber} was not found.`);
  }

  if (order.paymentStatus !== "paid") {
    throw new Error(
      "Cannot send a payment receipt for an order that is not marked as paid.",
    );
  }

  // Confirm that payment was recorded through the manual admin workflow.
  const [confirmation] = await db
    .select()
    .from(manualPaymentConfirmations)
    .where(eq(manualPaymentConfirmations.orderId, order.id))
    .limit(1);

  if (!confirmation) {
    throw new Error(
      "Cannot send manual payment receipt: payment confirmation record was not found.",
    );
  }

  if (Number(confirmation.amountPesewas) !== Number(order.totalPesewas)) {
    throw new Error(
      "Manual payment confirmation amount does not match the order total.",
    );
  }

  const recipientEmail = order.customerEmail.trim().toLowerCase();

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, order.id));

  if (items.length === 0) {
    throw new Error(
      `Cannot send receipt: order ${orderNumber} has no saved items.`,
    );
  }

  // Create or retrieve the payment receipt tracking record.
  await db
    .insert(orderReceiptEmails)
    .values({
      orderId: order.id,
      emailType: "payment_receipt",
      recipientEmail,
      status: "pending",
    })
    .onConflictDoNothing({
      target: [
        orderReceiptEmails.orderId,
        orderReceiptEmails.emailType,
      ],
    });

  const [receipt] = await db
    .select()
    .from(orderReceiptEmails)
    .where(
      and(
        eq(orderReceiptEmails.orderId, order.id),
        eq(orderReceiptEmails.emailType, "payment_receipt"),
      ),
    )
    .limit(1);

  if (!receipt) {
    throw new Error(
      "Could not create or retrieve the payment receipt tracking record.",
    );
  }

  // Atomically claim the receipt to prevent duplicate sends.
  const [claimedReceipt] = await db
    .update(orderReceiptEmails)
    .set({
      status: "sending",
      attempts: sql`${orderReceiptEmails.attempts} + 1`,
      recipientEmail,
      lastError: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(orderReceiptEmails.id, receipt.id),
        inArray(orderReceiptEmails.status, ["pending", "failed"]),
      ),
    )
    .returning({
      id: orderReceiptEmails.id,
    });

  if (!claimedReceipt) {
    const [currentReceipt] = await db
      .select()
      .from(orderReceiptEmails)
      .where(eq(orderReceiptEmails.id, receipt.id))
      .limit(1);

    if (currentReceipt?.status === "sent") {
      return {
        sent: true,
        alreadySent: true,
        id: currentReceipt.resendEmailId,
        orderNumber,
      };
    }

    return {
      sent: false,
      alreadyInProgress: currentReceipt?.status === "sending",
      orderNumber,
    };
  }

  const receiptData = {
    order,
    items,
    payment: null,
    inventoryReviewRequired: false,
    manualPayment: true,
  };

  let result;

  // First, ask Resend to send the manual payment receipt.
  try {
    result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Payment receipt for your Police Zebra order ${order.orderNumber}`,
      html: buildReceiptHtml(receiptData),
      text: buildReceiptText(receiptData),
    });
  } catch (error) {
    const errorMessage =
      error?.message || "Unknown manual payment receipt email error.";

    // A network or unexpected error may occur after Resend
    // has already accepted the email. Keep the status as sending.
    await db
      .update(orderReceiptEmails)
      .set({
        lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    console.error(
      `Police Zebra manual payment receipt outcome is uncertain. Order: ${orderNumber}. Reason: ${errorMessage}`,
    );

    throw new Error(
      "The manual payment receipt sending outcome is uncertain. Check Resend before retrying.",
    );
  }

  // A returned 4xx error is a definite API rejection.
  if (result.error) {
    const errorMessage =
      result.error.message ||
      "Resend could not send the manual payment receipt.";

    const statusCode = Number(result.error.statusCode);

    if (statusCode >= 400 && statusCode < 500) {
      await db
        .update(orderReceiptEmails)
        .set({
          status: "failed",
          lastError: errorMessage.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    } else {
      // Server-side or unclassified errors may have an uncertain outcome.
      await db
        .update(orderReceiptEmails)
        .set({
          lastError: `Uncertain sending outcome: ${errorMessage}`.slice(0, 5000),
          updatedAt: new Date(),
        })
        .where(eq(orderReceiptEmails.id, receipt.id));
    }

    throw new Error(errorMessage);
  }

  // Without a Resend ID, acceptance cannot be safely established.
  if (!result.data?.id) {
    await db
      .update(orderReceiptEmails)
      .set({
        lastError:
          "Uncertain sending outcome: Resend returned no email ID. Sending outcome is uncertain.",
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    throw new Error(
      "Resend returned no email ID. Check Resend before retrying.",
    );
  }

  // Only mark the receipt as sent after Resend returns an ID.
  // Keep this database update outside the sending catch block.
  await db
    .update(orderReceiptEmails)
    .set({
      status: "sent",
      resendEmailId: result.data.id,
      lastError: null,
      sentAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(orderReceiptEmails.id, receipt.id));

  console.log(
    `Police Zebra manual payment receipt submitted successfully. Order: ${orderNumber}, Recipient: ${recipientEmail}, Resend ID: ${result.data.id}`,
  );

  return {
    sent: true,
    id: result.data.id,
    orderNumber,
  };
}