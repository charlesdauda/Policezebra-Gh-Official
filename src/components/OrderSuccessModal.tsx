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
      <div className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl border border-(--border) bg-white p-5 text-center shadow-2xl sm:p-6">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-600 text-2xl text-white">
          <i className="ri-check-line" aria-hidden="true" />
        </span>

        <p className="mt-5 text-[12px] font-semibold uppercase tracking-[0.14em] text-(--black)">
          Order received
        </p>

        <h2
          id="order-success-title"
          className="mt-2 text-[24px] font-semibold uppercase leading-tight tracking-[0.01em] text-(--black)"
        >
          Thank you, {firstName}!
        </h2>

        <p className="mt-3 text-[14px] leading-5 text-(--grey)">
          We’ll email{" "}
          <strong className="break-all font-semibold text-(--black)">
            {email}
          </strong>{" "}
          after our team reviews your order.
        </p>

        <div className="mt-5 text-left">
          <div className="flex items-center justify-between gap-4 border-(--border)">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
              Order number
            </span>
            <strong className="break-all py-3 text-[14px] font-semibold text-(--navy)">
              {orderNo}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-4 border-(--border) py-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
              Order total
            </span>
            <strong className="text-[18px] font-semibold text-(--navy)">
              {ghsFmt(total)}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-4 border-(--border) py-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
              Status
            </span>
            <span className="text-right text-[12px] font-semibold uppercase tracking-[0.06em] text-red-400">
              Awaiting review · Unpaid
            </span>
          </div>
        </div>

        <p className="mt-3 text-[13px] text-(--grey)">
          No payment has been made yet.
        </p>

        <Link
          to="/"
          className="mt-5 flex h-11 w-full cursor-pointer items-center justify-center rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-6 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity duration-200 hover:opacity-90"
        >
          Okay
        </Link>
      </div>
    </div>
  );
};

export default OrderSuccessModal;