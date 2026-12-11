
import { useState } from "react";
import type {
  ChangeEvent,
  FormEvent,
  ReactNode,
} from "react";
import { Link } from "react-router-dom";
import { variantText } from "../context/cartContext";
import { useCart } from "../context/useCart";
import { eurFmt, ghsFmt } from "../data/products";
import OrderSuccessModal from "./OrderSuccessModal";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  region: string;
  city: string;
  address: string;
  mapsLink: string;
  instructions: string;
}

type ErrorKey = keyof FormState | "agree";
type Errors = Partial<Record<ErrorKey, string>>;

interface ApiError {
  error?: string;
  message?: string;
}

interface ApiOrderResponse {
  orderNumber?: string;
  totalPesewas?: number;
  currency?: string;
  status?: string;
  paymentStatus?: string;
  message?: string;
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
    instructions: "",
  });

  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [requestError, setRequestError] = useState("");

  const [success, setSuccess] = useState<{
    orderNo: string;
    total: number;
    name: string;
    email: string;
  } | null>(null);

  const set =
    (key: keyof FormState) =>
    (
      event: ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement
      >,
    ) => {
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
      found.phone = "Please enter a valid phone number.";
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

    if (
      form.mapsLink.trim() &&
      !/^https?:\/\/\S+/i.test(form.mapsLink.trim())
    ) {
      found.mapsLink = "Please enter a valid URL.";
    }

    if (!agree) {
      found.agree = "Please agree to the terms to continue.";
    }

    return found;
  };

  const onSubmit = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    if (submitting || lines.length === 0) return;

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
            mapsLink: form.mapsLink.trim() || undefined,
            instructions: form.instructions.trim() || undefined,
          },
          items: lines.map((line) => ({
            productId: line.product.id,
            color: line.color,
            size: line.size,
            quantity: line.qty,
          })),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as
        ApiOrderResponse & ApiError;

      if (!response.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "We could not place your order. Please try again.",
        );
      }

      if (
        !data.orderNumber ||
        !Number.isSafeInteger(data.totalPesewas)
      ) {
        throw new Error(
          "The server returned an incomplete order confirmation. Please contact Police Zebra before submitting again.",
        );
      }

      // Use the server-calculated order total, not the browser subtotal.
      const orderTotalGhs = data.totalPesewas! / 100;

      setSuccess({
        orderNo: data.orderNumber,
        total: orderTotalGhs,
        name: form.fullName.trim(),
        email: form.email.trim(),
      });

      // Clear the cart only after the server confirms order creation.
      clear();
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

  if (success) {
    return (
      <section className="min-h-[60svh]">
        <OrderSuccessModal {...success} />
      </section>
    );
  }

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

  return (
    <section className="pb-16 pt-10 sm:pb-20 sm:pt-14">
      <div className="mx-auto grid w-full max-w-350 gap-8 px-4 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <form
          onSubmit={onSubmit}
          noValidate
          className="h-fit rounded-xl border border-(--border) bg-(--white) p-5 sm:p-6"
        >
          <h2 className="text-[20px] font-semibold uppercase tracking-[0.01em] text-(--black)">
            Delivery details
          </h2>

          <p className="mt-4 rounded-md bg-(--ivory) px-4 py-3 text-[14px] leading-relaxed text-(--grey)">
            Enter your contact and delivery information. Once
            you place your order, our team will review it and
            contact you to arrange payment and delivery.
          </p>

          <div className="mt-6 space-y-5">
            <Field
              id="fullName"
              label="Full name"
              error={errors.fullName}
            >
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                value={form.fullName}
                onChange={set("fullName")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field
              id="email"
              label="Email address"
              error={errors.email}
            >
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={set("email")}
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field
              id="phone"
              label="Phone number"
              error={errors.phone}
            >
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
                Our team will use this number to contact you
                about your order.
              </p>
            </Field>

            <Field
              id="region"
              label="Region"
              error={errors.region}
            >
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

            <Field
              id="city"
              label="City / Town"
              error={errors.city}
            >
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

            <Field
              id="address"
              label="Delivery address"
              error={errors.address}
            >
              <textarea
                id="address"
                rows={4}
                autoComplete="street-address"
                value={form.address}
                onChange={set("address")}
                className={`${inputClass} resize-y py-3`}
              />
            </Field>

            <Field
              id="mapsLink"
              label="Google Maps link"
              optional
              error={errors.mapsLink}
            >
              <input
                id="mapsLink"
                type="url"
                value={form.mapsLink}
                onChange={set("mapsLink")}
                placeholder="Paste a Google Maps pin link"
                className={`${inputClass} h-12`}
              />
            </Field>

            <Field
              id="instructions"
              label="Additional delivery instructions"
              optional
            >
              <textarea
                id="instructions"
                rows={3}
                value={form.instructions}
                onChange={set("instructions")}
                placeholder="Landmarks, directions or other helpful details"
                className={`${inputClass} resize-y py-3`}
              />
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
                , and consent to my order details being processed
                to fulfil this purchase.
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
                <i
                  className="ri-loader-4-line animate-spin text-xl"
                  aria-hidden="true"
                />
                Placing your order…
              </>
            ) : (
              "Place order"
            )}
          </button>

          <p className="mt-3 text-center text-xs leading-relaxed text-(--grey)">
            No payment is taken at this stage. Our team will
            contact you after reviewing your order.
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
              The final order total, including the configured
              delivery fee, will be calculated securely by the
              server.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
};

export default CheckoutForm;
