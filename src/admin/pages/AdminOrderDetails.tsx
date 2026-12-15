import { useCallback, useEffect, useState } from "react";
import { useNavigate, useOutletContext, useParams } from "react-router-dom";
import { adminRequest } from "../services/api";
import { SkeletonForm, SkeletonTable } from "../components/AdminSkeleton";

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
  paymentStatus: "pending" | "paid";
  approvedAt: string | null;
  approvedBy: string | null;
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

type ManualPaymentConfirmation = {
  id: string;
  amountPesewas: number;
  confirmedAt: string;
  confirmedBy: string;
};

type OrderResponse = {
  order: Order;
  items: OrderItem[];
  payments: Payment[];
  manualPaymentConfirmation: ManualPaymentConfirmation | null;
};

type Receipt = {
  status: string;
  attempts: number;
  lastError: string | null;
  resendEmailId: string | null;
  sentAt: string | null;
  updatedAt: string | null;
};

type ReceiptResponse = {
  orderNumber: string;
  customerEmail: string;
  receipts: {
    order_approval: Receipt | null;
    payment_receipt: Receipt | null;
    order_cancellation: Receipt | null;
  };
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
  const { refreshUnreadCount } = useOutletContext<{
    refreshUnreadCount: () => Promise<void>;
  }>();

  const [order, setOrder] = useState<Order | null>(null);
  const [items, setItems] = useState<OrderItem[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [manualPaymentConfirmation, setManualPaymentConfirmation] =
    useState<ManualPaymentConfirmation | null>(null);

  const [approvalReceipt, setApprovalReceipt] =
    useState<Receipt | null>(null);

  const [paymentReceipt, setPaymentReceipt] =
    useState<Receipt | null>(null);

  const [cancellationReceipt, setCancellationReceipt] =
    useState<Receipt | null>(null);

  const [retryingEmailType, setRetryingEmailType] = useState<
    "order_approval" | "payment_receipt" | "order_cancellation" | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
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
      setManualPaymentConfirmation(data.manualPaymentConfirmation);

      try {
        const receiptData = await adminRequest<ReceiptResponse>(
          `/orders/${id}/receipt`
        );

        setApprovalReceipt(receiptData.receipts.order_approval);
        setPaymentReceipt(receiptData.receipts.payment_receipt);
        setCancellationReceipt(receiptData.receipts.order_cancellation);
      } catch {
        setApprovalReceipt(null);
        setPaymentReceipt(null);
        setCancellationReceipt(null);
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

  useEffect(() => {
    if (!id) return;

    let active = true;

    const markOrderNotificationRead = async () => {
      try {
        await adminRequest(`/orders/${id}/notification/read`, {
          method: "PATCH",
        });

        if (active) {
          await refreshUnreadCount();
        }
      } catch (err) {
        console.error("Could not mark order notification as read:", err);
      }
    };

    void markOrderNotificationRead();

    return () => {
      active = false;
    };
  }, [id, refreshUnreadCount]);

  // Approve WhatsApp order
  const approveOrder = async () => {
    if (!order) return;

    setUpdating(true);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{
        order: Order;
        message: string;
      }>(`/orders/${order.id}/approve`, {
        method: "POST",
      });

      setOrder(data.order);
      setSuccess(data.message);

      await refreshUnreadCount();
      await loadOrder();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to approve order."
      );
    } finally {
      setUpdating(false);
    }
  };

  // Manually confirm payment received
  const markOrderPaid = async () => {
    if (!order) return;

    setUpdating(true);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{
        order: Order;
        message: string;
      }>(`/orders/${order.id}/mark-paid`, {
        method: "POST",
      });

      setOrder(data.order);
      setSuccess(data.message);

      await loadOrder();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to confirm payment."
      );
    } finally {
      setUpdating(false);
    }
  };

  // Update order fulfilment status
  const updateStatus = async (
    nextStatus: "processing" | "shipped" | "fulfilled" | "cancelled"
  ) => {
    if (!order) return;

    setUpdating(true);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{
        order: Order;
        email?: {
          sent: boolean;
          alreadyInProgress?: boolean;
        };
      }>(
        `/orders/${order.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      setOrder(data.order);

      setSuccess(
        nextStatus === "cancelled"
          ? data.email?.sent
            ? "Order cancelled and customer email sent."
            : data.email?.alreadyInProgress
              ? "Order cancelled; customer email is being sent."
              : "Order cancelled, but the customer email could not be sent. Check the email status below."
          : `Order status updated to ${statusLabels[nextStatus]}.`
      );

      if (nextStatus === "cancelled") {
        try {
          const receiptData = await adminRequest<ReceiptResponse>(
            `/orders/${order.id}/receipt`
          );
          setCancellationReceipt(receiptData.receipts.order_cancellation);
        } catch (receiptError) {
          const message =
            receiptError instanceof Error
              ? receiptError.message
              : "Unable to refresh the cancellation email status.";
          setError(`Order cancelled, but email status could not be refreshed. ${message}`);
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update order."
      );
    } finally {
      setUpdating(false);
    }
  };

  // Retry an order email after checking its recorded delivery status.
  const retryReceipt = async (
    emailType: "order_approval" | "payment_receipt" | "order_cancellation",
    confirmNotAccepted = false
  ) => {
    if (!order) return;

    const emailLabel =
      emailType === "order_approval"
        ? "order approval email"
        : emailType === "payment_receipt"
          ? "payment receipt"
          : "cancellation email";

    setRetryingEmailType(emailType);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{
        success: boolean;
        message: string;
        emailType: "order_approval" | "payment_receipt" | "order_cancellation";
        alreadySent?: boolean;
      }>(`/orders/${order.id}/receipt/retry`, {
        method: "POST",
        body: JSON.stringify({
          emailType,
          ...(confirmNotAccepted && { confirmNotAccepted: true }),
        }),
      });

      const receiptData = await adminRequest<ReceiptResponse>(
        `/orders/${order.id}/receipt`
      );

      setApprovalReceipt(receiptData.receipts.order_approval);
      setPaymentReceipt(receiptData.receipts.payment_receipt);
      setCancellationReceipt(receiptData.receipts.order_cancellation);

      setSuccess(data.message || `${emailLabel} retry completed.`);
    } catch (err) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : `Unable to retry ${emailLabel}.`;

      try {
        const receiptData = await adminRequest<ReceiptResponse>(
          `/orders/${order.id}/receipt`
        );
        setApprovalReceipt(receiptData.receipts.order_approval);
        setPaymentReceipt(receiptData.receipts.payment_receipt);
        setCancellationReceipt(receiptData.receipts.order_cancellation);
      } catch (receiptError) {
        const receiptErrorMessage =
          receiptError instanceof Error
            ? receiptError.message
            : "Unable to refresh the email status.";
        setError(`${errorMessage} ${receiptErrorMessage}`);
        return;
      }

      setError(errorMessage);
    } finally {
      setRetryingEmailType(null);
    }
  };

  const getNextAction = () => {
    if (!order) return null;

    switch (order.status) {
      case "paid":
        return {
          label: "Start processing",
          next: "processing" as const,
        };

      case "processing":
        return {
          label: "Mark as shipped",
          next: "shipped" as const,
        };

      case "shipped":
        return {
          label: "Mark fulfilled",
          next: "fulfilled" as const,
        };

      case "pending":
        return {
          label: "Cancel pending order",
          next: "cancelled" as const,
        };

      default:
        return null;
    }
  };

  if (loading) {
    return (
      <div className="-m-5 min-h-[calc(100vh-76px)] space-y-6 bg-white p-5 sm:-m-8 sm:p-8" role="status" aria-label="Loading order details">
        <SkeletonForm />
        <SkeletonTable rows={4} columns={4} />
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
      {/* Header */}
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

          {order.status === "pending" && !order.approvedAt && (
            <button
              type="button"
              disabled={updating}
              onClick={() => void approveOrder()}
              className="rounded-lg bg-[#0b294d] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {updating ? "Please wait..." : "Approve order"}
            </button>
          )}

          {order.status === "pending" &&
            order.approvedAt &&
            order.paymentStatus === "pending" && (
              <button
                type="button"
                disabled={updating}
                onClick={() => void markOrderPaid()}
                className="rounded-lg bg-green-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {updating ? "Please wait..." : "Confirm payment"}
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

      {/* Error message */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Success message */}
      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {success}
        </div>
      )}

      {/* Inventory warning */}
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
          {/* Ordered products */}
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
                      Quantity: {item.quantity} ×{" "}
                      {formatMoney(item.unitPricePesewas)}
                    </p>
                  </div>

                  <p className="font-semibold text-gray-900">
                    {formatMoney(item.totalPricePesewas)}
                  </p>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t border-gray-100 bg-white p-5">
              <MoneyRow
                label="Subtotal"
                value={order.subtotalPesewas}
              />

              <MoneyRow
                label="Delivery fee"
                value={order.deliveryFeePesewas}
              />

              <div className="flex justify-between border-t border-gray-200 pt-3">
                <span className="font-semibold text-gray-900">
                  Order total
                </span>

                <span className="text-lg font-bold text-[#0b294d]">
                  {formatMoney(order.totalPesewas)}
                </span>
              </div>
            </div>
          </section>

          {/* Payment information */}
          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                Payment information
              </h2>
            </div>

            <div className="space-y-3 border-b border-gray-100 p-5">
              <InfoRow
                label="Ordering method"
                value="Guest checkout / manual payment"
              />

              <InfoRow
                label="Payment status"
                value={
                  order.paymentStatus === "paid"
                    ? "Payment confirmed"
                    : "Awaiting payment"
                }
              />

              <InfoRow
                label="Payment confirmed at"
                value={formatDate(order.paidAt)}
              />

              {manualPaymentConfirmation && (
                <div className="mt-4 space-y-3 rounded-lg border border-green-200 bg-green-50 p-4">
                  <p className="text-sm font-semibold text-green-800">
                    Manual payment confirmation
                  </p>

                  <InfoRow
                    label="Confirmed amount"
                    value={formatMoney(manualPaymentConfirmation.amountPesewas)}
                  />

                  <InfoRow
                    label="Confirmation date"
                    value={formatDate(manualPaymentConfirmation.confirmedAt)}
                  />

                  <InfoRow
                    label="Confirmed by"
                    value={manualPaymentConfirmation.confirmedBy}
                  />
                </div>
              )}
            </div>

            {payments.length === 0 ? (
              <p className="p-5 text-sm text-gray-500">
                No online payment transaction is attached to this order.
                Manual payment confirmation is tracked above.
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

                    <InfoRow
                      label="Legacy Paystack reference"
                      value={payment.paystackReference}
                    />

                    <InfoRow
                      label="Transaction ID"
                      value={payment.transactionId || "Not available"}
                    />

                    <InfoRow
                      label="Payment channel"
                      value={payment.channel || "Not available"}
                    />

                    <InfoRow
                      label="Currency"
                      value={payment.currency}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Customer emails */}
          <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="font-semibold text-gray-900">
                Customer emails
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Track and retry each order email separately.
              </p>
            </div>

            <div className="grid gap-5 p-5 lg:grid-cols-2">
              <ReceiptPanel
                title="Order approval email"
                recipient={order.customerEmail}
                receipt={approvalReceipt}
                eligible={Boolean(order.approvedAt)}
                retrying={retryingEmailType === "order_approval"}
                onRetry={() => void retryReceipt("order_approval")}
                onRecover={() => void retryReceipt("order_approval", true)}
              />

              <ReceiptPanel
                title="Payment receipt"
                recipient={order.customerEmail}
                receipt={paymentReceipt}
                eligible={order.paymentStatus === "paid"}
                retrying={retryingEmailType === "payment_receipt"}
                onRetry={() => void retryReceipt("payment_receipt")}
                onRecover={() => void retryReceipt("payment_receipt", true)}
              />

              <ReceiptPanel
                title="Cancellation email"
                recipient={order.customerEmail}
                receipt={cancellationReceipt}
                eligible={order.status === "cancelled"}
                retrying={retryingEmailType === "order_cancellation"}
                onRetry={() => void retryReceipt("order_cancellation")}
                onRecover={() => void retryReceipt("order_cancellation", true)}
              />
            </div>
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Customer information */}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">
              Customer information
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500">
                  Customer name
                </p>

                <p className="mt-1 font-semibold text-gray-900">
                  {order.customerName}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Email address
                </p>

                <a
                  href={`mailto:${order.customerEmail}`}
                  className="mt-1 block break-all text-sm text-[#0b294d] hover:underline"
                >
                  {order.customerEmail}
                </a>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Phone number
                </p>

                <a
                  href={`tel:${order.customerPhone}`}
                  className="mt-1 block text-sm text-[#0b294d] hover:underline"
                >
                  {order.customerPhone}
                </a>
              </div>

            </div>
          </section>

          {/* Delivery information */}
          <section className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="font-semibold text-gray-900">
              Delivery information
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs text-gray-500">
                  Region and city
                </p>

                <p className="mt-1 text-sm font-medium text-gray-900">
                  {order.city}, {order.region}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Delivery address
                </p>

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

          {/* Order timeline */}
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
                label="Order approved"
                date={formatDate(order.approvedAt)}
                active={Boolean(order.approvedAt)}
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

// Individual email status panel
const ReceiptPanel = ({
  title,
  recipient,
  receipt,
  eligible,
  retrying,
  onRetry,
  onRecover,
}: {
  title: string;
  recipient: string;
  receipt: Receipt | null;
  eligible: boolean;
  retrying: boolean;
  onRetry: () => void;
  onRecover: () => void;
}) => {
  const sent = receipt?.status === "sent";
  const sending = receipt?.status === "sending";
  const [recoveryConfirmed, setRecoveryConfirmed] = useState(false);

  const uncertainOutcome =
    sending &&
    Boolean(
      receipt?.lastError?.startsWith("Uncertain sending outcome:")
    );

  const updatedAt = receipt?.updatedAt
    ? new Date(receipt.updatedAt).getTime()
    : NaN;

  const tenMinutes = 10 * 60 * 1000;

  const recoveryAvailable =
    uncertainOutcome &&
    Number.isFinite(updatedAt) &&
    Date.now() - updatedAt >= tenMinutes;

  const recoveryWaiting =
    uncertainOutcome && !recoveryAvailable;

  return (
    <div className="space-y-3 rounded-lg border border-gray-200 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-gray-900">
          {title}
        </h3>

        <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
          {receipt?.status
            ? receipt.status.replaceAll("_", " ")
            : "Not sent yet"}
        </span>
      </div>

      <InfoRow
        label="Recipient"
        value={recipient}
      />

      <InfoRow
        label="Attempts"
        value={String(receipt?.attempts ?? 0)}
      />

      <InfoRow
        label="Last sent"
        value={formatDate(receipt?.sentAt ?? null)}
      />

      {receipt?.lastError && (
        <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
          {receipt.lastError}
        </p>
      )}

      {recoveryWaiting && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-800">
            Email outcome needs verification
          </p>

          <p className="mt-1 text-xs leading-5 text-amber-700">
            Wait at least 10 minutes from the last recorded attempt.
            Then check Resend to confirm whether the email was accepted
            before authorizing another attempt.
          </p>
        </div>
      )}

      {recoveryAvailable && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs font-semibold text-amber-800">
            Manual recovery available
          </p>

          <p className="mt-1 text-xs leading-5 text-amber-700">
            This email has an uncertain sending outcome. Check Resend
            first. Only authorize recovery if Resend confirms that
            the email was not accepted. Otherwise, the customer could
            receive duplicate emails.
          </p>
        </div>
      )}

      {!eligible && !sent && (
        <p className="text-xs text-gray-500">
          This email becomes available after the required order step.
        </p>
      )}

      {recoveryAvailable ? (
        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
            <input
              type="checkbox"
              checked={recoveryConfirmed}
              onChange={(e) => setRecoveryConfirmed(e.target.checked)}
              disabled={retrying}
              className="mt-0.5 h-4 w-4 accent-amber-600"
            />

            <span className="text-xs leading-5 text-amber-800">
              I have checked Resend and confirmed that this email was
              not accepted. I understand that proceeding without checking
              could send a duplicate email.
            </span>
          </label>

          <button
            type="button"
            disabled={!eligible || retrying || !recoveryConfirmed}
            onClick={() => {
              setRecoveryConfirmed(false);
              onRecover();
            }}
            className="w-full rounded-lg bg-amber-600 px-3 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {retrying ? "Recovering..." : "Authorize email recovery"}
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={!eligible || sent || sending || retrying}
          onClick={onRetry}
          className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {retrying
            ? "Sending..."
            : sent
              ? "Email already sent"
              : sending
                ? "Email is sending..."
                : "Retry email"}
        </button>
      )}
    </div>
  );
};

// Money row
const MoneyRow = ({
  label,
  value,
}: {
  label: string;
  value: number;
}) => (
  <div className="flex justify-between gap-4 text-sm">
    <span className="text-gray-500">{label}</span>

    <span className="font-medium text-gray-800">
      {formatMoney(value)}
    </span>
  </div>
);

// Information row
const InfoRow = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => (
  <div className="flex flex-col justify-between gap-1 sm:flex-row sm:gap-4">
    <span className="text-xs text-gray-500">
      {label}
    </span>

    <span className="break-all text-sm font-medium text-gray-800 sm:text-right">
      {value}
    </span>
  </div>
);

// Timeline item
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
      <p className="text-sm font-semibold text-gray-800">
        {label}
      </p>

      <p className="mt-1 text-xs text-gray-500">
        {date}
      </p>
    </div>
  </div>
);

export default AdminOrderDetails;