
import { useRef, useState } from "react";
import type { ChangeEvent, FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { variantText } from "../context/cartContext";
import { useCart } from "../context/useCart";
import { eurFmt, ghsFmt } from "../data/products";
import OrderSuccessModal from "./OrderSuccessModal";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

type Provider = "mtn" | "vod" | "atl";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  region: string;
  city: string;
  address: string;
  mapsLink: string;
}

type ErrorKey = keyof FormState | "agree";
type Errors = Partial<Record<ErrorKey, string>>;

interface PaymentState {
  orderNo: string;
  reference: string;
  total: number;
  name: string;
  email: string;
  message: string;
}

interface ApiError {
  error?: string;
}

interface ApiOrderResponse {
  orderNumber: string;
  reference: string;
  amountPesewas: number;
  displayText?: string;
}

const inputClass =
  "mt-2 w-full rounded-md border border-(--border) bg-(--white) px-4 text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)";

const Field = ({
  id,
  label,
  optional,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  children: ReactNode;
}) => (
  <div>
    <label
      htmlFor={id}
      className="text-[14px] font-medium text-(--black)"
    >
      {label}
      {optional && (
        <span className="font-normal text-(--grey)">
          {" "}(optional)
        </span>
      )}
    </label>

    {children}

    {error && (
      <p className="mt-1.5 text-[13px] text-red-700" role="alert">
        {error}
      </p>
    )}
  </div>
);

const wait = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const CheckoutForm = () => {
  const {
    lines,
    subtotalGhs,
    subtotalEur,
    removeItem,
    clear,
  } = useCart();

  const [form, setForm] = useState<FormState>({
    fullName: "",
    email: "",
    phone: "",
    region: "",
    city: "",
    address: "",
    mapsLink: "",
  });

  const [provider, setProvider] = useState<Provider>("mtn");
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [requestError, setRequestError] = useState("");

  const [waiting, setWaiting] = useState<PaymentState | null>(null);

  const [failure, setFailure] = useState<{
    orderNo: string;
    message: string;
  } | null>(null);

  const [success, setSuccess] = useState<{
    orderNo: string;
    total: number;
    name: string;
    email: string;
  } | null>(null);

  const pollController = useRef<AbortController | null>(null);

  const set = (key: keyof FormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((current) => ({
        ...current,
        [key]: event.target.value,
      }));
    };

  const validate = (): Errors => {
    const found: Errors = {};

    if (form.fullName.trim().length < 2) {
      found.fullName = "Please enter your full name.";
    }

    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      found.email = "Please enter a valid email address.";
    }

    if (form.phone.replace(/\D/g, "").length < 10) {
      found.phone =
        "Enter a valid Mobile Money number.";
    }

    if (form.region.trim().length < 2) {
      found.region = "Please enter your region.";
    }

    if (form.city.trim().length < 2) {
      found.city = "Please enter your city or town.";
    }

    if (form.address.trim().length < 5) {
      found.address = "Please enter your delivery address.";
    }

    if (!agree) {
      found.agree = "Please agree to the terms to continue.";
    }

    return found;
  };

  const finishFromStatus = (
    status: string,
    orderNo: string,
    total: number,
    name: string,
    email: string,
  ) => {
    if (
      ["paid", "processing", "shipped", "fulfilled"].includes(status)
    ) {
      clear();
      setWaiting(null);
      setFailure(null);

      setSuccess({
        orderNo,
        total,
        name,
        email,
      });

      return true;
    }

    if (["failed", "cancelled"].includes(status)) {
      setWaiting(null);

      setFailure({
        orderNo,
        message:
          "Your payment was not completed. Your cart has been kept so you can try again.",
      });

      return true;
    }

    return false;
  };

  const checkPayment = async (payment: PaymentState) => {
    if (checking) return;

    setChecking(true);
    setRequestError("");

    const controller = new AbortController();

    pollController.current?.abort();
    pollController.current = controller;

    try {
      // Allow up to 180 seconds for Mobile Money approval.
      for (let attempt = 0; attempt < 60; attempt++) {
        await wait(3000);

        if (controller.signal.aborted) return;

        const response = await fetch(
          `${API_BASE}/api/orders/${encodeURIComponent(
            payment.orderNo,
          )}/status?email=${encodeURIComponent(payment.email)}`,
          { signal: controller.signal },
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            (data as ApiError).error ||
              "Unable to check payment status.",
          );
        }

        if (
          finishFromStatus(
            data.order?.status,
            payment.orderNo,
            payment.total,
            payment.name,
            payment.email,
          )
        ) {
          return;
        }
      }

      // Ask the backend to verify the transaction after polling.
      const verifyResponse = await fetch(
        `${API_BASE}/api/payments/verify/${encodeURIComponent(
          payment.reference,
        )}`,
        { signal: controller.signal },
      );

      const verified = await verifyResponse.json().catch(() => ({}));

      if (!verifyResponse.ok) {
        throw new Error(
          (verified as ApiError).error ||
            "Unable to verify the payment yet.",
        );
      }

      if (verified.status === "success") {
        finishFromStatus(
          "paid",
          payment.orderNo,
          payment.total,
          payment.name,
          payment.email,
        );
      } else if (verified.status === "failed") {
        finishFromStatus(
          "failed",
          payment.orderNo,
          payment.total,
          payment.name,
          payment.email,
        );
      } else {
        setWaiting({
          ...payment,
          message:
            "Your payment is still awaiting confirmation. Please do not make another payment.",
        });
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setRequestError(
          error instanceof Error
            ? error.message
            : "Unable to check payment status.",
        );
      }
    } finally {
      if (!controller.signal.aborted) {
        setChecking(false);
      }
    }
  };

  const onSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (submitting || waiting) return;

    const found = validate();

    setErrors(found);
    setRequestError("");

    if (Object.keys(found).length > 0) return;

    setSubmitting(true);

    try {
      const response = await fetch(`${API_BASE}/api/orders`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          customer: {
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            region: form.region.trim(),
            city: form.city.trim(),
            address: form.address.trim(),
            mapsLink: form.mapsLink.trim(),
          },

          payment: {
            provider,
          },

          items: lines.map((line) => ({
            productId: line.product.id,
            color: line.color,
            size: line.size,
            quantity: line.qty,
          })),
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok && response.status !== 202) {
        throw new Error(
          (data as ApiError).error ||
            "Could not start your Mobile Money payment.",
        );
      }

      const paymentData = data as ApiOrderResponse;

      if (
        !paymentData.orderNumber ||
        !paymentData.reference ||
        !Number.isSafeInteger(paymentData.amountPesewas)
      ) {
        throw new Error("The payment server returned an invalid response.");
      }

      const pending: PaymentState = {
        orderNo: paymentData.orderNumber,
        reference: paymentData.reference,
        total: paymentData.amountPesewas / 100,
        name: form.fullName.trim(),
        email: form.email.trim(),
        message:
          paymentData.displayText ||
          "Check your phone and approve the Mobile Money payment request.",
      };

      setWaiting(pending);

      void checkPayment(pending);
    } catch (error) {
      setRequestError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // SUCCESS SCREEN
  if (success) {
    return (
      <section className="min-h-[60svh]">
        <OrderSuccessModal {...success} />
      </section>
    );
  }

  // FAILURE SCREEN
  if (failure) {
    return (
      <div
        className="fixed inset-0 z-110 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[3px]"
        role="dialog"
        aria-modal="true"
        aria-label="Payment not completed"
      >
        <div className="w-full max-w-md rounded-xl bg-(--white) p-6 text-center shadow-2xl sm:p-8">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-red-100 text-[30px] text-red-700">
            <i className="ri-close-line" />
          </span>

          <h2 className="mt-5 text-[25px] font-semibold uppercase text-(--black)">
            Payment not completed
          </h2>

          <p className="mt-3 text-[14px] leading-relaxed text-(--grey)">
            {failure.message}
          </p>

          <p className="mt-3 text-sm font-semibold text-(--black)">
            Order reference: {failure.orderNo}
          </p>

          <button
            type="button"
            onClick={() => setFailure(null)}
            className="mt-6 h-12 w-full rounded-md bg-(--navy) px-5 text-sm font-semibold uppercase tracking-wide text-white"
          >
            Return to checkout
          </button>
        </div>
      </div>
    );
  }

  // WAITING FOR MOBILE MONEY APPROVAL
  if (waiting) {
    return (
      <section className="flex min-h-[60svh] items-center justify-center px-4 py-14">
        <div className="w-full max-w-lg rounded-xl border border-(--border) bg-(--white) p-6 text-center shadow-sm sm:p-9">
          <span className="mx-auto flex size-16 items-center justify-center rounded-full bg-(--ivory) text-3xl text-(--navy)">
            <i className="ri-smartphone-line" />
          </span>

          <h2 className="mt-5 text-2xl font-semibold uppercase text-(--black)">
            Approve on your phone
          </h2>

          <p className="mt-3 text-sm leading-relaxed text-(--grey)">
            {waiting.message}
          </p>

          <p className="mt-5 text-sm text-(--grey)">
            Order{" "}
            <strong className="text-(--black)">
              {waiting.orderNo}
            </strong>
          </p>

          <p className="mt-1 text-2xl font-semibold text-(--navy)">
            {ghsFmt(waiting.total)}
          </p>

          {checking && (
            <p
              className="mt-5 flex items-center justify-center gap-2 text-sm text-(--grey)"
              role="status"
            >
              <i className="ri-loader-4-line animate-spin text-lg" />
              Waiting for Paystack confirmation…
            </p>
          )}

          {requestError && (
            <p className="mt-4 text-sm text-red-700" role="alert">
              {requestError}
            </p>
          )}

          {!checking && (
            <button
              type="button"
              onClick={() => void checkPayment(waiting)}
              className="mt-6 h-12 w-full rounded-md bg-(--navy) px-5 text-sm font-semibold uppercase tracking-wide text-white"
            >
              Check payment status
            </button>
          )}

          <p className="mt-4 text-xs leading-relaxed text-(--grey)">
            Never share your Mobile Money PIN with anyone.
            Enter it only through your network's official approval prompt.
            Do not submit another payment while this one is pending.
          </p>
        </div>
      </section>
    );
  }

  // EMPTY CART
  if (lines.length === 0) {
    return (
      <section className="flex min-h-[50svh] items-center justify-center px-5 py-16 sm:py-20">
        <div className="flex max-w-md flex-col items-center text-center">
          <span className="flex size-20 items-center justify-center rounded-full bg-(--white) text-[36px] text-(--navy) ring-1 ring-(--border)">
            <i className="ri-shopping-bag-3-line" aria-hidden="true" />
          </span>

          <h2 className="mt-6 text-[26px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[32px]">
            Nothing to check out
          </h2>

          <p className="mt-3 text-base leading-normal text-(--grey)">
            Your cart is empty. Add something first and come back.
          </p>

          <Link
            to="/shop"
            className="mt-8 inline-flex h-13 items-center justify-center rounded-md bg-(--navy) px-8 text-[15px] font-semibold uppercase tracking-[0.06em] text-(--white) transition-colors hover:bg-[#061a33]"
          >
            Continue shopping
          </Link>
        </div>
      </section>
    );
  }

  // CHECKOUT FORM
  return (
    <section className="pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto grid w-full max-w-350 gap-8 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <form
          onSubmit={onSubmit}
          noValidate
          className="h-fit rounded-xl border border-(--border) bg-(--white) p-5 sm:p-6"
        >
          <h2 className="text-[20px] font-semibold uppercase tracking-[0.01em] text-(--black)">
            Shipping details
          </h2>

          <p className="mt-4 rounded-md bg-(--ivory) px-4 py-3 text-[14px] leading-normal text-(--grey)">
            Orders are delivered by Uber. A clear address, and a Google Maps link if you have one, helps your courier find you fast.
          </p>

          <div className="mt-6 space-y-5">
            <Field id="fullName" label="Full name" error={errors.fullName}>
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                value={form.fullName}
                onChange={set("fullName")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field id="email" label="Email" error={errors.email}>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set("email")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field id="phone" label="Mobile Money number" error={errors.phone}>
              <input
                id="phone"
                type="tel"
                autoComplete="tel"
                inputMode="tel"
                placeholder="e.g. 024 123 4567"
                value={form.phone}
                onChange={set("phone")}
                className={`${inputClass} h-12`}
              />

              <p className="mt-1 text-xs text-(--grey)">
                This number receives the payment approval prompt.
              </p>
            </Field>

            <Field id="region" label="Region" error={errors.region}>
              <input
                id="region"
                type="text"
                autoComplete="address-level1"
                placeholder="e.g. Greater Accra"
                value={form.region}
                onChange={set("region")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field id="city" label="City / Town" error={errors.city}>
              <input
                id="city"
                type="text"
                autoComplete="address-level2"
                placeholder="e.g. Accra"
                value={form.city}
                onChange={set("city")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field id="address" label="Delivery address" error={errors.address}>
              <textarea
                id="address"
                rows={4}
                autoComplete="street-address"
                value={form.address}
                onChange={set("address")}
                className={`${inputClass} resize-y py-3`}
              />
            </Field>

            <Field id="mapsLink" label="Google Maps link" optional>
              <input
                id="mapsLink"
                type="url"
                value={form.mapsLink}
                onChange={set("mapsLink")}
                placeholder="Paste a Google Maps pin link"
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field id="provider" label="Mobile Money network">
              <select
                id="provider"
                value={provider}
                onChange={(event) =>
                  setProvider(event.target.value as Provider)
                }
                className={`${inputClass} h-12`}
              >
                <option value="mtn">MTN Mobile Money</option>
                <option value="vod">Telecel Cash</option>
                <option value="atl">ATMoney / AirtelTigo Money</option>
              </select>
            </Field>
          </div>

          <div className="mt-6">
            <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-normal text-(--grey)">
              <input
                type="checkbox"
                checked={agree}
                onChange={(event) => setAgree(event.target.checked)}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-(--navy)"
              />

              <span>
                I agree to the{" "}
                <span className="font-semibold text-(--navy)">
                  terms of service
                </span>{" "}
                and{" "}
                <span className="font-semibold text-(--navy)">
                  privacy policy
                </span>
                , and consent to my order details being processed to fulfil this purchase.
              </span>
            </label>

            {errors.agree && (
              <p className="mt-1.5 text-[13px] text-red-700" role="alert">
                {errors.agree}
              </p>
            )}
          </div>

          {requestError && (
            <p
              className="mt-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700"
              role="alert"
            >
              {requestError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-md bg-(--navy) px-4 text-[14px] font-semibold uppercase tracking-wider text-(--white) transition-colors hover:bg-[#061a33] disabled:cursor-wait disabled:opacity-70 sm:text-[15px]"
          >
            {submitting ? (
              <>
                <i className="ri-loader-4-line animate-spin text-xl" aria-hidden="true" />
                Sending payment request…
              </>
            ) : (
              <>Request Mobile Money payment</>
            )}
          </button>

          <p className="mt-3 text-center text-xs text-(--grey)">
            Secure payment processing by Paystack. Your PIN is never entered on this website.
          </p>
        </form>

        <aside className="order-first h-fit rounded-xl border border-(--border) bg-(--white) p-5 sm:p-6 lg:sticky lg:top-40 lg:order-last">
          <h2 className="text-[20px] font-semibold uppercase tracking-[0.01em] text-(--black)">
            Order summary
          </h2>

          <ul className="mt-5 divide-y divide-(--border) border-t border-(--border)">
            {lines.map((line) => (
              <li
                key={line.key}
                className="flex items-start gap-3 py-4"
              >
                <img
                  src={line.product.image}
                  alt=""
                  className="size-14 shrink-0 rounded-md border border-(--border) object-cover"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium leading-snug text-(--black)">
                    {line.product.name}
                  </p>

                  <p className="mt-0.5 text-[13px] text-(--grey)">
                    {variantText(line)} × {line.qty}
                  </p>
                </div>

                <p className="shrink-0 text-[15px] font-semibold text-(--black)">
                  {ghsFmt(line.product.ghs * line.qty)}
                </p>

                <button
                  type="button"
                  onClick={() => removeItem(line.key)}
                  aria-label={`Remove ${line.product.name}`}
                  className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[18px] text-(--grey) transition-colors hover:bg-black/10 hover:text-(--black)"
                >
                  <i className="ri-close-line" />
                </button>
              </li>
            ))}
          </ul>

          <div className="space-y-3 border-t border-(--border) pt-5">
            <div className="flex items-baseline justify-between text-[15px] text-(--grey)">
              <span>Subtotal</span>
              <span>{ghsFmt(subtotalGhs)}</span>
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-[18px] font-semibold text-(--black)">
                Subtotal
              </span>

              <span className="text-[22px] font-semibold text-(--navy)">
                {ghsFmt(subtotalGhs)}
              </span>
            </div>

            <p className="text-right text-[13px] text-(--grey)">
              {eurFmt(subtotalEur)}
            </p>

            <p className="text-xs leading-relaxed text-(--grey)">
              The final amount is calculated securely by the server using current catalogue prices and the configured delivery fee.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default CheckoutForm;
