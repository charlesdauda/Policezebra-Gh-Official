
import crypto from "node:crypto";
import { requirePaystackConfig } from "../config/paystack.js";

const API = "https://api.paystack.co";
const REQUEST_TIMEOUT_MS = 20000;

export const SUPPORTED_PROVIDERS = Object.freeze({
  mtn: "MTN Mobile Money",
  vod: "Telecel Cash",
  atl: "ATMoney",
});

/**
 * Make an authenticated request to Paystack.
 */
async function request(path, options = {}) {
  const secretKey = requirePaystackConfig();

  let response;

  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      },
    });
  } catch (error) {
    if (error.name === "TimeoutError") {
      const timeoutError = new Error(
        "Paystack request timed out. Check the transaction status before retrying.",
      );
      timeoutError.code = "PAYSTACK_TIMEOUT";
      throw timeoutError;
    }

    const networkError = new Error(
      "Unable to connect to Paystack. Check your internet connection and try again.",
    );
    networkError.code = "PAYSTACK_NETWORK_ERROR";
    throw networkError;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok || !payload?.status) {
    const error = new Error(
      payload?.message ||
        `Paystack request failed with HTTP ${response.status}.`,
    );

    error.status = response.status;
    error.code = "PAYSTACK_API_ERROR";
    error.paystackResponse = payload;

    throw error;
  }

  return payload.data;
}

/**
 * Normalize Ghanaian phone numbers to local format.
 *
 * Accepted examples:
 * 0241234567
 * 233241234567
 * +233241234567
 */
export function normalizeGhanaPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");

  let normalized = digits;

  if (digits.startsWith("233") && digits.length === 12) {
    normalized = `0${digits.slice(3)}`;
  }

  if (
    normalized.length !== 10 ||
    !/^0[235]\d{8}$/.test(normalized)
  ) {
    throw new Error(
      "Enter a valid Ghanaian Mobile Money number, for example 0241234567.",
    );
  }

  return normalized;
}

/**
 * Initiate an on-site Ghana Mobile Money payment.
 *
 * Paystack sends an approval request to the customer's phone.
 * The customer approves through their Mobile Money provider.
 *
 * This function does not confirm that payment is complete.
 */
export async function chargeMobileMoney({
  email,
  amountPesewas,
  reference,
  phone,
  provider,
  metadata = {},
}) {
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("A valid customer email address is required.");
  }

  if (
    !Number.isSafeInteger(amountPesewas) ||
    amountPesewas <= 0
  ) {
    throw new Error(
      "Payment amount must be a positive integer in pesewas.",
    );
  }

  // Paystack references allow letters, numbers, hyphens,
  // periods and equals signs. Spaces are not allowed.
  if (
    !reference ||
    !/^[a-z0-9.=-]+$/i.test(reference) ||
    reference.length > 100
  ) {
    throw new Error("Invalid Paystack payment reference.");
  }

  if (!Object.hasOwn(SUPPORTED_PROVIDERS, provider)) {
    throw new Error("Unsupported Mobile Money provider.");
  }

  const normalizedPhone = normalizeGhanaPhone(phone);

  const data = await request("/charge", {
    method: "POST",
    body: JSON.stringify({
      email: email.trim().toLowerCase(),
      amount: String(amountPesewas),
      currency: "GHS",
      reference,
      mobile_money: {
        phone: normalizedPhone,
        provider,
      },
      metadata,
    }),
  });

  return {
    reference: data.reference || reference,
    status: data.status,
    displayText:
      data.display_text ||
      "Check your phone and approve the Mobile Money payment request.",
    gatewayResponse: data,
    provider,
    phone: normalizedPhone,
  };
}

/**
 * Verify a Mobile Money charge.
 */
export async function verifyCharge(reference) {
  if (!reference) {
    throw new Error("A payment reference is required.");
  }

  return request(
    `/charge/${encodeURIComponent(reference)}`,
    { method: "GET" },
  );
}

/**
 * Verify a transaction using Paystack's transaction verification endpoint.
 *
 * This is used by the payment verification route and webhook handler.
 */
export async function verifyTransaction(reference) {
  if (!reference) {
    throw new Error("A payment reference is required.");
  }

  return request(
    `/transaction/verify/${encodeURIComponent(reference)}`,
    { method: "GET" },
  );
}

/**
 * Validate Paystack webhook signatures using the raw request body.
 */
export function isValidWebhookSignature(rawBody, signature) {
  if (
    !Buffer.isBuffer(rawBody) ||
    !signature ||
    !/^[a-f0-9]{128}$/i.test(signature)
  ) {
    return false;
  }

  const secretKey = requirePaystackConfig();

  const expected = crypto
    .createHmac("sha512", secretKey)
    .update(rawBody)
    .digest();

  const actual = Buffer.from(signature, "hex");

  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected)
  );
}
