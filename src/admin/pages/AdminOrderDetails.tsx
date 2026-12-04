
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminRequest } from "../services/api";

type OrderStatus =
  | "pending"
  | "paid"
  | "processing"
  | "shipped"
  | "fulfilled"
  | "failed"
  | "cancelled";

type Order = {
  id: string;
  orderNumber: string;
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  region: string;
  city: string;
  deliveryAddress: string;
  googleMapsLink: string | null;
  deliveryInstructions: string | null;
  subtotalPesewas: number;
  deliveryFeePesewas: number;
  totalPesewas: number;
  status: OrderStatus;
  inventoryReviewRequired: boolean;
  createdAt: string;
  paidAt: string | null;
};

type OrderItem = {
  id: string;
  productId: string;
  productName: string;
  color: string;
  size: string;
  quantity: number;
  unitPricePesewas: number;
  totalPricePesewas: number;
};

type Payment = {
  paystackReference: string;
  transactionId: string | null;
  amountPesewas: number;
  currency: string;
  channel: string | null;
  status: "initialized" | "success" | "failed" | "abandoned";
};

type OrderResponse = {
  order: Order;
  items: OrderItem[];
  payments: Payment[];
};

type Receipt = {
  status: string;
  attempts: number;
  lastError: string | null;
  resendEmailId: string | null;
  sentAt: string | null;
};

type ReceiptResponse = {
  orderNumber: string;
  customerEmail: string;
  receipt: Receipt;
};

const formatMoney = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(pesewas / 100);

const formatDate = (date: string | null) => {
  if (!date) return "Not available";

  return new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
};

const statusStyles: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-green-50 text-green-700",
  processing: "bg-blue-50 text-blue-700",
  shipped: "bg-purple-50 text-purple-700",
  fulfilled: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
};

const paymentStyles: Record<Payment["status"], string> = {
  initialized: "bg-amber-50 text-amber-700",
  success: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-700",
  abandoned: "bg-gray-100 text-gray-600",
};

const statusLabels: Record<OrderStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  processing: "Processing",
  shipped: "Shipped",
  fulfilled: "Fulfilled",
  failed: "Failed",
  cancelled: "Cancelled",
};

const AdminOrderDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [retryingReceipt, setRetryingReceipt] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadOrder = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<OrderResponse>(`/orders/${id}`);

      setOrder(data.order);
      setItems(data.items);
      setPayments(data.payments);

      try {
        const receiptData = await adminRequest<ReceiptResponse>(
          `/orders/${id}/receipt`
        );
        setReceipt(receiptData.receipt);
      } catch {
        setReceipt(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load order."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const updateStatus = async (
    nextStatus: "processing" | "shipped" | "fulfilled" | "cancelled"
  ) => {
    if (!order) return;

    const message =
      nextStatus === "cancelled"
        ? `Cancel order ${order.orderNumber}? Its pending stock reservation will be released.`
        : `Change order status to ${statusLabels[nextStatus]}?`;

    if (!window.confirm(message)) return;

    setUpdating(true);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{ order: Order }>(
        `/orders/${order.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      setOrder(data.order);
      setSuccess(`Order status updated to ${statusLabels[nextStatus]}.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update order."
      );
    } finally {
      setUpdating(false);
    }
  };

  const retryReceipt = async () => {
    if (!order) return;

    if (
      !window.confirm(
        `Retry sending the receipt to ${order.customerEmail}?`
      )
    ) {
      return;
    }

    setRetryingReceipt(true);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{
        success: boolean;
        message: string;
        receipt?: Receipt;
        alreadySent?: boolean;
      }>(`/orders/${order.id}/receipt/retry`, {
        method: "POST",
      });

      if (data.receipt) {
        setReceipt(data.receipt);
      } else {
        const receiptData = await adminRequest<ReceiptResponse>(
          `/orders/${order.id}/receipt`
        );
        setReceipt(receiptData.receipt);
      }

      setSuccess(data.message || "Receipt retry submitted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to retry receipt."
      );
    } finally {
      setRetryingReceipt(false);
    }
  };

  const getNextAction = () => {
    if (!order) return null;

    switch (order.status) {
      case "paid":
        return { label: "Start processing", next: "processing" as const };
      case "processing":
        return { label: "Mark as shipped", next: "shipped" as const };
      case "shipped":
        return { label: "Mark fulfilled", next: "fulfilled" as const };
      case "pending":
        return { label: "Cancel pending order", next: "cancelled" as const };
      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="-m-5 flex min-h-[calc(100vh-76px)] items-center justify-center bg-white p-5 text-sm text-gray-500 sm:-m-8 sm:p-8">
        <i className="ri-loader-4-line mr-2 animate-spin text-lg" />
        Loading order details...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="-m-5 min-h-[calc(100vh-76px)] bg-white p-5 sm:-m-8 sm:p-8">
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <i className="ri-file-search-line text-4xl text-gray-300" />
          <h2 className="mt-3 font-semibold text-gray-900">
            Order not found
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {error || "This order could not be found."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/admin/orders")}
            className="mt-5 rounded-lg bg-[#0b294d] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Back to orders
          </button>
        </div>
      </div>
    );
  }

  const nextAction = getNextAction();

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-6 bg-white p-5 sm:-m-8 sm:p-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <button
            type="button"
            onClick={() => navigate("/admin/orders")}
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#0b294d]"
          >
            <i className="ri-arrow-left-line" />
            Back to orders
          </button>

          <p className="text-sm text-gray-500">Order management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0b294d]">
            {order.orderNumber}
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Placed {formatDate(order.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${statusStyles[order.status]}`}
          >
            {statusLabels[order.status]}
          </span>

          {nextAction && (
            <button
              type="button"
              disabled={updating}
              onClick={() => void updateStatus(nextAction.next)}
              className="rounded-lg bg-[#0b294d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#123d6b] disabled:opacity-50"
            >
              {updating ? "Updating..." : nextAction.label}
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadOrder()}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            title="Refresh order"
          >
            <i className="ri-refresh-line" />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {order.inventoryReviewRequired && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <i className="ri-alert-line mt-0.5 text-xl text-amber-700" />
          <div>
            <p className="font-semibold text-amber-800">
              Inventory review required
            </p>
            <p className="mt-1 text-sm text-amber-700">
              Review the inventory for this order before proceeding with fulfilment.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                Ordered products
              </h2>
            </div>

            <div className="divide-y divide-gray-100">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-gray-900">
                      {item.productName}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Colour: {item.color} · Size: {item.size}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      Quantity: {item.quantity} × {formatMoney(item.unitPricePesewas)}
                    </p>
                  </div>

                  <p className="font-semibold text-gray-900">
                    {formatMoney(item.totalPricePesewas)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-gray-100 bg-white p-5">
              <MoneyRow label="Subtotal" value={order.subtotalPesewas} />
              <MoneyRow label="Delivery fee" value={order.deliveryFeePesewas} />
              <div className="flex justify-between border-t border-gray-200 pt-3">
                <span className="font-semibold text-gray-900">Order total</span>
                <span className="text-lg font-bold text-[#0b294d]">
                  {formatMoney(order.totalPesewas)}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                Payment information
              </h2>
            </div>

            {payments.length === 0 ? (
              <p className="p-5 text-sm text-gray-500">
                No payment record is available for this order.
              </p>
            ) : (
              <div className="divide-y divide-gray-100">
                {payments.map((payment) => (
                  <div
                    key={payment.paystackReference}
                    className="space-y-3 p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold text-gray-900">
                        {formatMoney(payment.amountPesewas)}
                      </p>
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${paymentStyles[payment.status]}`}
                      >
                        {payment.status}
                      </span>
                    </div>

                    <InfoRow label="Paystack reference" value={payment.paystackReference} />
                    <InfoRow label="Transaction ID" value={payment.transactionId || "Not available"} />
                    <InfoRow label="Payment channel" value={payment.channel || "Not available"} />
                    <InfoRow label="Currency" value={payment.currency} />
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="flex flex-col justify-between gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-semibold text-gray-900">
                  Order receipt
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Receipt email delivery information.
                </p>
              </div>

              {receipt && (
                <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">
                  {receipt.status.replaceAll("_", " ")}
                </span>
              )}
            </div>

            <div className="space-y-3 p-5">
              <InfoRow label="Recipient" value={order.customerEmail} />
              <InfoRow label="Attempts" value={String(receipt?.attempts ?? 0)} />
              <InfoRow
                label="Last sent"
                value={formatDate(receipt?.sentAt || null)}
              />

              {receipt?.lastError && (
                <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {receipt.lastError}
                </p>
              )}

              {["paid", "processing", "shipped", "fulfilled"].includes(order.status) && (
                <button
                  type="button"
                  disabled={retryingReceipt || receipt?.status === "sent"}
                  onClick={() => void retryReceipt()}
                  className="rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {retryingReceipt
                    ? "Submitting..."
                    : receipt?.status === "sent"
                      ? "Receipt already sent"
                      : "Retry receipt email"}
                </button>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">
              Customer information
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500">Customer name</p>
                <p className="mt-1 font-semibold text-gray-900">
                  {order.customerName}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Email address</p>
                <a
                  href={`mailto:${order.customerEmail}`}
                  className="mt-1 block break-all text-sm text-[#0b294d] hover:underline"
                >
                  {order.customerEmail}
                </a>
              </div>

              <div>
                <p className="text-xs text-gray-500">Phone number</p>
                <a
                  href={`tel:${order.customerPhone}`}
                  className="mt-1 block text-sm text-[#0b294d] hover:underline"
                >
                  {order.customerPhone}
                </a>
              </div>

              <a
                href={`https://wa.me/${order.customerPhone.replace(/\D/g, "")}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-green-700"
              >
                <i className="ri-whatsapp-line text-lg" />
                Contact on WhatsApp
              </a>
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">
              Delivery information
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500">Region and city</p>
                <p className="mt-1 text-sm font-medium text-gray-900">
                  {order.city}, {order.region}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Delivery address</p>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                  {order.deliveryAddress}
                </p>
              </div>

              {order.deliveryInstructions && (
                <div>
                  <p className="text-xs text-gray-500">
                    Delivery instructions
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-gray-700">
                    {order.deliveryInstructions}
                  </p>
                </div>
              )}

              {order.googleMapsLink && (
                <a
                  href={order.googleMapsLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-semibold text-[#0b294d] hover:bg-gray-50"
                >
                  <i className="ri-map-pin-line text-lg" />
                  Open delivery location
                  <i className="ri-external-link-line" />
                </a>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">
              Order timeline
            </h2>

            <div className="mt-4 space-y-4">
              <TimelineItem
                label="Order placed"
                date={formatDate(order.createdAt)}
                active
              />
              <TimelineItem
                label="Payment received"
                date={formatDate(order.paidAt)}
                active={Boolean(order.paidAt)}
              />
              <TimelineItem
                label="Current status"
                date={statusLabels[order.status]}
                active
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

const MoneyRow = ({
  label,
  value,
}: {
  label: string;
  value: number;
}) => (
  <div className="flex justify-between gap-4 text-sm">
    <span className="text-gray-500">{label}</span>
    <span className="font-medium text-gray-800">{formatMoney(value)}</span>
  </div>
);

const InfoRow = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => (
  <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
    <span className="text-xs text-gray-500">{label}</span>
    <span className="break-all text-sm font-medium text-gray-800 sm:text-right">
      {value}
    </span>
  </div>
);

const TimelineItem = ({
  label,
  date,
  active,
}: {
  label: string;
  date: string;
  active: boolean;
}) => (
  <div className="flex gap-3">
    <span
      className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
        active
          ? "bg-green-100 text-green-700"
          : "bg-gray-100 text-gray-400"
      }`}
    >
      <i className={active ? "ri-check-line" : "ri-time-line"} />
    </span>
    <div>
      <p className="text-sm font-semibold text-gray-800">{label}</p>
      <p className="mt-1 text-xs text-gray-500">{date}</p>
    </div>
  </div>
);

export default AdminOrderDetails;
