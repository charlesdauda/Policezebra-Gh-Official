import { Resend } from "resend";
import { and, eq, inArray, sql } from "drizzle-orm";

import { env } from "../config/env.js";
import { db, schema } from "../db/index.js";

const {
  orders,
  orderItems,
  payments,
  orderReceiptEmails,
  storeSettings,
} = schema;

const resend = env.RESEND_API_KEY
  ? new Resend(env.RESEND_API_KEY)
  : null;

const BRAND = {
  name: "POLICE ZEBRA",
  navy: "#0B294D",
  black: "#080808",
  ivory: "#F7F5F0",
  champagne: "#B9A98A",
  muted: "#777777",
};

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
      <td style="padding:16px 0;border-bottom:1px solid #e9e5dc;">
        <div style="font-size:14px;font-weight:700;color:${BRAND.black};">
          ${escapeHtml(item.productName)}
        </div>
        <div style="font-size:12px;color:${BRAND.muted};margin-top:5px;">
          Colour: ${escapeHtml(item.color)} &nbsp; | &nbsp;
          Size: ${escapeHtml(item.size)} &nbsp; | &nbsp;
          Qty: ${Number(item.quantity)}
        </div>
      </td>
      <td align="right" valign="middle"
        style="padding:16px 0;border-bottom:1px solid #e9e5dc;
        font-size:14px;font-weight:600;color:${BRAND.black};white-space:nowrap;">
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
}) {
  const customerName = escapeHtml(order.customerName);
  const orderNumber = escapeHtml(order.orderNumber);
  const paymentReference = escapeHtml(order.reference);

  const itemRows = renderItems(items);

  const inventoryNotice = inventoryReviewRequired
    ? `
      <div style="margin-top:20px;padding:15px;background:#fff7e6;
        border-left:4px solid #d99a27;border-radius:4px;">
        <strong style="color:#805b14;">Order review in progress</strong>
        <p style="margin:7px 0 0;font-size:13px;line-height:1.6;color:#805b14;">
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

<body style="margin:0;padding:0;background:${BRAND.ivory};
  font-family:Poppins,Arial,Helvetica,sans-serif;color:${BRAND.black};">

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
    style="background:${BRAND.ivory};padding:30px 12px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0"
          style="max-width:620px;background:#ffffff;border-radius:8px;
          overflow:hidden;">

          <!-- Brand header -->
          <tr>
            <td style="background:${BRAND.navy};padding:34px 30px;text-align:center;">

              <div style="font-family:Poppins,Arial,sans-serif;
                font-size:25px;font-weight:800;letter-spacing:3px;
                color:#ffffff;">
                POLICE ZEBRA
              </div>

              <div style="margin-top:9px;font-family:Arial,sans-serif;
                font-size:10px;letter-spacing:3px;color:${BRAND.champagne};">
                STYLE. CONFIDENCE. IDENTITY.
              </div>

              <div style="width:45px;height:2px;background:${BRAND.champagne};
                margin:22px auto 0;"></div>

            </td>
          </tr>

          <!-- Confirmation -->
          <tr>
            <td style="padding:35px 30px 20px;">

              <div style="font-size:11px;font-weight:700;letter-spacing:2px;
                color:${BRAND.champagne};">
                PAYMENT CONFIRMED
              </div>

              <h1 style="margin:13px 0 10px;font-size:27px;line-height:1.3;
                color:${BRAND.navy};font-weight:700;">
                Thank you, ${customerName}.
              </h1>

              <p style="margin:0;font-size:14px;line-height:1.8;
                color:#666666;">
                Your payment has been successfully verified.
                Your Police Zebra order is confirmed.
                Keep this email as your order receipt.
              </p>

            </td>
          </tr>

          <!-- Order reference -->
          <tr>
            <td style="padding:10px 30px 25px;">

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="background:${BRAND.ivory};
                border-radius:6px;">
                <tr>
                  <td style="padding:18px;">
                    <div style="font-size:10px;letter-spacing:1.5px;
                      color:${BRAND.muted};">
                      ORDER NUMBER
                    </div>
                    <div style="margin-top:7px;font-size:18px;
                      font-weight:700;color:${BRAND.navy};">
                      ${orderNumber}
                    </div>
                    <div style="margin-top:13px;font-size:11px;
                      color:${BRAND.muted};">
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

              <h2 style="margin:0 0 15px;font-size:14px;letter-spacing:1px;
                color:${BRAND.navy};">
                YOUR ORDER
              </h2>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0">
                ${itemRows}
              </table>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="margin-top:18px;">

                <tr>
                  <td style="padding:7px 0;font-size:13px;color:#666666;">
                    Subtotal
                  </td>
                  <td align="right" style="padding:7px 0;font-size:13px;">
                    ${money(order.subtotalPesewas)}
                  </td>
                </tr>

                <tr>
                  <td style="padding:7px 0;font-size:13px;color:#666666;">
                    Delivery fee
                  </td>
                  <td align="right" style="padding:7px 0;font-size:13px;">
                    ${money(order.deliveryFeePesewas)}
                  </td>
                </tr>

                <tr>
                  <td colspan="2" style="padding-top:12px;
                    border-top:1px solid #e9e5dc;"></td>
                </tr>

                <tr>
                  <td style="padding:8px 0;font-size:15px;
                    font-weight:700;color:${BRAND.navy};">
                    TOTAL PAID
                  </td>
                  <td align="right" style="padding:8px 0;font-size:21px;
                    font-weight:800;color:${BRAND.navy};">
                    ${money(order.totalPesewas)}
                  </td>
                </tr>

              </table>

            </td>
          </tr>

          <!-- Payment details -->
          <tr>
            <td style="padding:5px 30px 25px;">

              <h2 style="margin:0 0 14px;font-size:14px;letter-spacing:1px;
                color:${BRAND.navy};">
                PAYMENT DETAILS
              </h2>

              <table role="presentation" width="100%" cellspacing="0"
                cellpadding="0" style="background:#fafafa;padding:16px;">

                <tr>
                  <td style="padding:6px 0;font-size:12px;color:#777;">
                    Payment method
                  </td>
                  <td align="right" style="padding:6px 0;font-size:12px;
                    font-weight:600;">
                    ${escapeHtml(payment?.channel || "Mobile Money")}
                  </td>
                </tr>

                <tr>
                  <td style="padding:6px 0;font-size:12px;color:#777;">
                    Payment status
                  </td>
                  <td align="right" style="padding:6px 0;font-size:12px;
                    font-weight:700;color:#16834a;">
                    PAID
                  </td>
                </tr>

                <tr>
                  <td style="padding:6px 0;font-size:12px;color:#777;">
                    Paystack reference
                  </td>
                  <td align="right" style="padding:6px 0;font-size:11px;
                    font-weight:600;word-break:break-all;">
                    ${paymentReference}
                  </td>
                </tr>

              </table>

            </td>
          </tr>

          <!-- Delivery details -->
          <tr>
            <td style="padding:5px 30px 25px;">

              <h2 style="margin:0 0 14px;font-size:14px;letter-spacing:1px;
                color:${BRAND.navy};">
                DELIVERY DETAILS
              </h2>

              <div style="font-size:13px;line-height:1.8;color:#555555;">
                <strong style="color:${BRAND.black};">
                  ${customerName}
                </strong><br>
                ${escapeHtml(order.customerPhone)}<br>
                ${escapeHtml(order.deliveryAddress)}<br>
                ${escapeHtml(order.city)}, ${escapeHtml(order.region)}
              </div>

              ${order.deliveryInstructions ? `
                <p style="margin:12px 0 0;font-size:12px;color:#777;
                  line-height:1.6;">
                  <strong>Delivery instructions:</strong>
                  ${escapeHtml(order.deliveryInstructions)}
                </p>
              ` : ""}

              ${order.googleMapsLink ? `
                <p style="margin:10px 0 0;">
                  <a href="${escapeHtml(order.googleMapsLink)}"
                    style="font-size:12px;color:${BRAND.navy};">
                    View delivery location
                  </a>
                </p>
              ` : ""}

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
          <tr>
            <td style="background:${BRAND.navy};padding:28px 30px;
              text-align:center;">

              <div style="font-size:15px;font-weight:800;
                letter-spacing:2px;color:#ffffff;">
                POLICE ZEBRA
              </div>

              <p style="margin:12px 0 0;font-size:12px;line-height:1.7;
                color:#e2e7ed;">
                Thank you for choosing Police Zebra.
                We appreciate your order.
              </p>

              <div style="margin-top:17px;font-size:10px;
                letter-spacing:1.5px;color:${BRAND.champagne};">
                STYLE. CONFIDENCE. IDENTITY.
              </div>

              <p style="margin:18px 0 0;font-size:10px;
                color:#c5ced8;">
                This is an automated order confirmation and payment receipt.
              </p>

            </td>
          </tr>

        </table>

      </td>
    </tr>
  </table>
</body>
</html>
`;
}

function buildReceiptText({ order, items, payment }) {
  const lines = items.map((item) =>
    `${item.productName} | ${item.color} | ${item.size} | Qty: ${item.quantity} | ${money(item.totalPricePesewas)}`,
  );

  return [
    "POLICE ZEBRA",
    "PAYMENT CONFIRMED",
    "",
    `Thank you, ${order.customerName}.`,
    "Your payment has been verified and your order is confirmed.",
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
    `Payment method: ${payment?.channel || "Mobile Money"}`,
    "Payment status: PAID",
    `Paystack reference: ${order.reference}`,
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

  try {
    const receiptData = {
      order,
      items,
      payment,
      inventoryReviewRequired:
        inventoryReviewRequired ||
        order.inventoryReviewRequired,
    };

    const result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Your Police Zebra order ${order.orderNumber} is confirmed`,
      html: buildReceiptHtml(receiptData),
      text: buildReceiptText(receiptData),
    });

    if (result.error) {
      throw new Error(
        result.error.message ||
        "Resend could not send the order receipt.",
      );
    }

    if (!result.data?.id) {
      throw new Error(
        "Resend did not return an email ID. Delivery could not be confirmed.",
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
      `Police Zebra receipt submitted successfully. Order: ${orderNumber}, Recipient: ${recipientEmail}, Resend ID: ${result.data.id}`,
    );

    return {
      sent: true,
      id: result.data.id,
      orderNumber,
    };
  } catch (error) {
    const errorMessage =
      error?.message || "Unknown receipt email error.";

    // Preserve the payment. Only the receipt status becomes failed.
    await db
      .update(orderReceiptEmails)
      .set({
        status: "failed",
        lastError: errorMessage.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    console.error(
      `Police Zebra receipt failed. Order: ${orderNumber}. Reason: ${errorMessage}`,
    );

    throw error;
  }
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

  const [settings] = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.id, "main"))
    .limit(1);

  const whatsappNumber = String(settings?.whatsappNumber || "").trim();

  if (!whatsappNumber) {
    throw new Error(
      "Cannot send approval email: the store WhatsApp number is missing from store settings.",
    );
  }

  // Convert the stored WhatsApp number into the international format
  // required by WhatsApp's wa.me links.
  let whatsappDigits = whatsappNumber.replace(/\D/g, "");

  if (whatsappDigits.startsWith("0")) {
    whatsappDigits = `233${whatsappDigits.slice(1)}`;
  }

  if (
    whatsappDigits.length < 10 ||
    whatsappDigits.length > 15
  ) {
    throw new Error(
      "The WhatsApp number in store settings is invalid.",
    );
  }

  const whatsappLink =
    `https://wa.me/${whatsappDigits}?text=` +
    encodeURIComponent(
      `Hello Police Zebra, I am following up on my approved order ${order.orderNumber}.`,
    );

  const itemRows = items.map((item) => `
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid #e9e5dc;">
        <strong>${escapeHtml(item.productName)}</strong>
        <div style="font-size:12px;color:#777;margin-top:5px;">
          Colour: ${escapeHtml(item.color)} |
          Size: ${escapeHtml(item.size)} |
          Qty: ${Number(item.quantity)}
        </div>
      </td>
      <td align="right" style="padding:12px 0;border-bottom:1px solid #e9e5dc;">
        ${money(item.totalPricePesewas)}
      </td>
    </tr>
  `).join("");

  const html = `
    <!DOCTYPE html>
    <html lang="en">
    <body style="margin:0;padding:30px 12px;background:${BRAND.ivory};
      font-family:Arial,Helvetica,sans-serif;color:${BRAND.black};">

      <table width="100%" cellspacing="0" cellpadding="0"
        style="max-width:620px;margin:auto;background:#fff;border-radius:8px;">

        <tr>
          <td style="background:${BRAND.navy};padding:30px;text-align:center;">
            <div style="font-size:25px;font-weight:800;letter-spacing:3px;color:#fff;">
              POLICE ZEBRA
            </div>
            <div style="margin-top:9px;font-size:10px;letter-spacing:3px;color:${BRAND.champagne};">
              STYLE. CONFIDENCE. IDENTITY.
            </div>
          </td>
        </tr>

        <tr>
          <td style="padding:35px 30px 20px;">
            <div style="font-size:11px;font-weight:700;letter-spacing:2px;color:${BRAND.champagne};">
              ORDER APPROVED
            </div>

            <h1 style="color:${BRAND.navy};font-size:26px;">
              Good news, ${escapeHtml(order.customerName)}!
            </h1>

            <p style="font-size:14px;line-height:1.8;color:#666;">
              Your Police Zebra order has been reviewed and approved.
              Please contact our team on WhatsApp to arrange payment
              and delivery.
            </p>
          </td>
        </tr>

        <tr>
          <td style="padding:10px 30px 25px;">
            <div style="background:${BRAND.ivory};padding:18px;border-radius:6px;">
              <div style="font-size:10px;letter-spacing:1.5px;color:${BRAND.muted};">
                ORDER NUMBER
              </div>
              <div style="margin-top:7px;font-size:18px;font-weight:700;color:${BRAND.navy};">
                ${escapeHtml(order.orderNumber)}
              </div>
            </div>
          </td>
        </tr>

        <tr>
          <td style="padding:5px 30px 25px;">
            <h2 style="font-size:14px;color:${BRAND.navy};">YOUR ORDER</h2>

            <table width="100%" cellspacing="0" cellpadding="0">
              ${itemRows}
            </table>

            <table width="100%" cellspacing="0" cellpadding="0"
              style="margin-top:15px;">
              <tr>
                <td style="padding:7px 0;color:#666;">Subtotal</td>
                <td align="right">${money(order.subtotalPesewas)}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;color:#666;">Delivery fee</td>
                <td align="right">${money(order.deliveryFeePesewas)}</td>
              </tr>
              <tr>
                <td style="padding:12px 0;border-top:1px solid #e9e5dc;
                  font-weight:700;color:${BRAND.navy};">
                  TOTAL DUE
                </td>
                <td align="right" style="padding:12px 0;border-top:1px solid #e9e5dc;
                  font-size:20px;font-weight:800;color:${BRAND.navy};">
                  ${money(order.totalPesewas)}
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <tr>
          <td style="padding:10px 30px 30px;text-align:center;">
            <h2 style="font-size:17px;color:${BRAND.navy};">
              Arrange Your Payment
            </h2>

            <p style="font-size:13px;line-height:1.8;color:#666;">
              Contact us on WhatsApp to discuss payment and delivery
              arrangements. Your order has been approved but is not yet paid.
            </p>

            <a href="${escapeHtml(whatsappLink)}"
              style="display:inline-block;margin-top:12px;padding:14px 25px;
              background:${BRAND.navy};color:#fff;text-decoration:none;
              font-size:13px;font-weight:700;border-radius:4px;">
              CONTACT US ON WHATSAPP
            </a>

            <p style="margin-top:14px;font-size:12px;color:#777;">
              WhatsApp: ${escapeHtml(whatsappNumber)}
            </p>
          </td>
        </tr>

        <tr>
          <td style="background:${BRAND.navy};padding:25px;text-align:center;color:#fff;">
            <strong style="letter-spacing:2px;">POLICE ZEBRA</strong>
            <p style="font-size:12px;line-height:1.7;color:#e2e7ed;">
              Thank you for choosing Police Zebra.
            </p>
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
    "Your order has been approved.",
    "Contact us on WhatsApp to arrange payment and delivery.",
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
    "Your order has been approved but is not yet paid.",
    `WhatsApp: ${whatsappNumber}`,
    `Contact us: ${whatsappLink}`,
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

  try {
    const result = await resend.emails.send({
      from: env.EMAIL_FROM,
      to: recipientEmail,
      subject: `Your Police Zebra order ${order.orderNumber} has been approved`,
      html,
      text: textBody,
    });

    if (result.error) {
      throw new Error(
        result.error.message || "Resend could not send the approval email.",
      );
    }

    if (!result.data?.id) {
      throw new Error("Resend did not return an email ID.");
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
      `Police Zebra approval email submitted. Order: ${orderNumber}, Resend ID: ${result.data.id}`,
    );

    return {
      sent: true,
      id: result.data.id,
      orderNumber,
    };
  } catch (error) {
    const errorMessage =
      error?.message || "Unknown approval email error.";

    await db
      .update(orderReceiptEmails)
      .set({
        status: "failed",
        lastError: errorMessage.slice(0, 5000),
        updatedAt: new Date(),
      })
      .where(eq(orderReceiptEmails.id, receipt.id));

    console.error(
      `Police Zebra approval email failed. Order: ${orderNumber}. Reason: ${errorMessage}`,
    );

    throw error;
  }
}