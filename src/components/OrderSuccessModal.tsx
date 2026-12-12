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
    // Fully lock the page behind the modal (including iOS Safari, which
    // ignores overflow:hidden on the body).
    const scrollY = window.scrollY;
    const { style } = document.body;
    const previous = {
      overflow: style.overflow,
      position: style.position,
      top: style.top,
      width: style.width,
    };

    style.overflow = "hidden";
    style.position = "fixed";
    style.top = `-${scrollY}px`;
    style.width = "100%";

    return () => {
      style.overflow = previous.overflow;
      style.position = previous.position;
      style.top = previous.top;
      style.width = previous.width;
      window.scrollTo(0, scrollY);
    };
  }, []);

  const firstName = name.trim().split(" ")[0];

  return (
    <div
      className="fixed inset-0 z-110 flex touch-none items-center justify-center overflow-hidden overscroll-none bg-black/55 p-6 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-success-title"
    >
      <div className="max-h-[calc(100dvh-3rem)] w-full max-w-72 overflow-y-auto overscroll-contain rounded-xl border border-(--border) bg-white p-4 text-center shadow-2xl sm:max-w-sm sm:p-6">
        <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-emerald-600 text-xl sm:size-12 sm:text-2xl text-white">
          <i className="ri-check-line" aria-hidden="true" />
        </span>

        <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] sm:mt-5 sm:text-[12px] text-(--black)">
          Order received
        </p>

        <h2
          id="order-success-title"
          className="mt-1.5 text-[19px] font-semibold uppercase leading-tight sm:mt-2 sm:text-[24px] tracking-[0.01em] text-(--black)"
        >
          Thank you, {firstName}!
        </h2>

        <p className="mt-2 text-[13px] leading-[18px] text-(--grey) sm:mt-3 sm:text-[14px] sm:leading-5">
          We’ll email{" "}
          <strong className="break-all font-semibold text-(--black)">
            {email}
          </strong>{" "}
          after our team reviews your order.
        </p>

        <div className="mt-4 text-left sm:mt-5">
          <div className="flex items-center justify-between gap-4 border-b border-(--border)">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-(--grey) sm:text-[11px]">
              Order number
            </span>
            <strong className="break-all py-2.5 text-[13px] font-semibold text-(--navy) sm:py-3 sm:text-[14px]">
              {orderNo}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-3 border-b border-(--border) py-2.5 sm:gap-4 sm:py-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-(--grey) sm:text-[11px]">
              Order total
            </span>
            <strong className="text-[16px] font-semibold text-(--navy) sm:text-[18px]">
              {ghsFmt(total)}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-3 border-b border-(--border) py-2.5 sm:gap-4 sm:py-3">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-(--grey) sm:text-[11px]">
              Status
            </span>
            <span className="text-right text-[11px] font-semibold uppercase tracking-[0.04em] text-amber-700 sm:text-[12px]">
              Awaiting review · Unpaid
            </span>
          </div>
        </div>

        <p className="mt-3 text-[12px] text-(--grey) sm:text-[13px]">
          No payment has been made yet.
        </p>

        <Link
          to="/"
          className="mt-4 flex h-10 w-full sm:mt-5 sm:h-11 cursor-pointer items-center justify-center rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-6 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity duration-200 hover:opacity-90"
        >
          Okay
        </Link>
      </div>
    </div>
  );
};

export default OrderSuccessModal;