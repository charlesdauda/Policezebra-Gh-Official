import { useEffect } from "react";
import { Link } from "react-router-dom";
import { ghsFmt } from "../data/products";

const OrderSuccessModal = ({
  orderNo,
  total,
  name,
  email,
}: {
  orderNo: string;
  total: number;
  name: string;
  email: string;
}) => {
  useEffect(() => {
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const firstName = name.trim().split(" ")[0];

  return (
    <div
      className="fixed inset-0 z-110 flex items-center justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-success-title"
    >
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl bg-(--white) p-5 text-center shadow-2xl sm:p-6">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-green-100 text-2xl text-green-700">
          <i className="ri-check-line" aria-hidden="true" />
        </span>

        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-(--champagne)">
          Order received
        </p>

        <h2
          id="order-success-title"
          className="mt-1 text-xl font-semibold text-(--black)"
        >
          Thank you, {firstName}!
        </h2>

        <p className="mt-2 text-sm leading-5 text-(--grey)">
          We’ll email{" "}
          <strong className="break-all text-(--black)">{email}</strong>{" "}
          after our team reviews your order.
        </p>

        <div className="mt-4 rounded-lg bg-(--ivory) px-4 text-left">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs text-(--grey)">
              Order number
            </span>
            <strong className="break-all py-3 text-sm text-(--navy)">
              {orderNo}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-(--border) py-3">
            <span className="text-xs text-(--grey)">Order total</span>
            <strong className="text-lg text-(--navy)">
              {ghsFmt(total)}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-(--border) py-3">
            <span className="text-xs text-(--grey)">Status</span>
            <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
              Awaiting review · Unpaid
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs text-(--grey)">
          No payment has been made yet.
        </p>

        <Link
          to="/"
          className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-md bg-(--navy) px-6 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#061a33]"
        >
          Okay
        </Link>
      </div>
    </div>
  );
};

export default OrderSuccessModal;
