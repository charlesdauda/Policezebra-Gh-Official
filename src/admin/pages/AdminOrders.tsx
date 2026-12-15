import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { adminRequest } from "../services/api";
import { SkeletonTable } from "../components/AdminSkeleton";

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
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  region: string;
  city: string;
  deliveryAddress: string;
  subtotalPesewas: number;
  deliveryFeePesewas: number;
  totalPesewas: number;
  status: OrderStatus;
  paymentStatus: "pending" | "paid";
  approvedAt: string | null;
  inventoryReviewRequired: boolean;
  createdAt: string;
};

type OrdersResponse = {
  orders: Order[];
};

type StatusFilter = "all" | OrderStatus;

type NextStatus = "processing" | "shipped" | "fulfilled" | "cancelled";

const statusStyles: Record<OrderStatus, string> = {
  pending: "border border-amber-700/30 bg-amber-50 text-amber-700",
  paid: "border border-emerald-700/30 bg-emerald-50 text-emerald-800",
  processing: "border border-(--navy)/30 bg-(--navy)/10 text-(--navy)",
  shipped: "border border-(--navy) bg-(--navy) text-(--white)",
  fulfilled: "border border-emerald-700 bg-emerald-700 text-(--white)",
  failed: "border border-red-700/30 bg-red-50 text-red-700",
  cancelled: "border border-(--border) bg-(--ivory) text-(--grey)",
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

const filterOptions: { label: string; value: StatusFilter }[] = [
  { label: "All orders", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Paid", value: "paid" },
  { label: "Processing", value: "processing" },
  { label: "Shipped", value: "shipped" },
  { label: "Fulfilled", value: "fulfilled" },
  { label: "Failed", value: "failed" },
  { label: "Cancelled", value: "cancelled" },
];

const formatMoney = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(pesewas / 100);

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));

const AdminOrders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<OrdersResponse>("/orders");
      setOrders(data.orders);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return orders.filter((order) => {
      const matchesSearch =
        !query ||
        order.orderNumber.toLowerCase().includes(query) ||
        order.customerName.toLowerCase().includes(query) ||
        order.customerEmail.toLowerCase().includes(query) ||
        order.customerPhone.toLowerCase().includes(query);

      const matchesStatus = filter === "all" || order.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, filter]);

  const counts = useMemo(
    () => ({
      total: orders.length,
      pending: orders.filter((order) => order.status === "pending").length,
      processing: orders.filter((order) => order.status === "processing")
        .length,
      completed: orders.filter((order) => order.status === "fulfilled").length,
    }),
    [orders]
  );

  const filterCounts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      all: orders.length,
      pending: 0,
      paid: 0,
      processing: 0,
      shipped: 0,
      fulfilled: 0,
      failed: 0,
      cancelled: 0,
    };

    orders.forEach((order) => {
      result[order.status] += 1;
    });

    return result;
  }, [orders]);

  const getNextAction = (status: OrderStatus) => {
    switch (status) {
      case "paid":
        return {
          label: "Start processing",
          next: "processing" as const,
          icon: "ri-play-line",
        };
      case "processing":
        return {
          label: "Mark shipped",
          next: "shipped" as const,
          icon: "ri-truck-line",
        };
      case "shipped":
        return {
          label: "Mark fulfilled",
          next: "fulfilled" as const,
          icon: "ri-check-double-line",
        };
      case "pending":
        return {
          label: "Cancel order",
          next: "cancelled" as const,
          icon: "ri-close-circle-line",
        };
      default:
        return null;
    }
  };

  const updateStatus = async (order: Order, nextStatus: NextStatus) => {
    const confirmation =
      nextStatus === "cancelled"
        ? `Cancel order ${order.orderNumber}? Its pending stock reservation will be released.`
        : `Change order ${order.orderNumber} to ${statusLabels[nextStatus]}?`;

    if (!window.confirm(confirmation)) return;

    setUpdatingId(order.id);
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

      setOrders((current) =>
        current.map((item) => (item.id === order.id ? data.order : item))
      );

      setSuccess(
        nextStatus === "cancelled"
          ? data.email?.sent
            ? `Order ${order.orderNumber} cancelled and customer email sent.`
            : data.email?.alreadyInProgress
              ? `Order ${order.orderNumber} cancelled; customer email is being sent.`
              : `Order ${order.orderNumber} cancelled, but the customer email could not be sent. Review the email status in order details.`
          : `Order ${order.orderNumber} updated to ${statusLabels[nextStatus]}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update order.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Store management
          </span>

          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Orders
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            Manage customer orders and track their fulfilment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading || updatingId !== null}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-not-allowed disabled:opacity-60"
        >
          <i
            className="ri-refresh-line text-[16px]"
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Success */}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-[14px] leading-normal text-emerald-800"
        >
          <i
            className="ri-checkbox-circle-line mt-0.5 text-[18px]"
            aria-hidden="true"
          />
          <span>{success}</span>
        </div>
      )}

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
        >
          <i
            className="ri-error-warning-line mt-0.5 text-[18px]"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
        <OrderStat
          label="Total orders"
          value={counts.total}
          icon="ri-shopping-bag-3-line"
          tone="navy"
        />
        <OrderStat
          label="Pending"
          value={counts.pending}
          icon="ri-time-line"
          tone="amber"
        />
        <OrderStat
          label="Processing"
          value={counts.processing}
          icon="ri-settings-3-line"
          tone="navy"
        />
        <OrderStat
          label="Fulfilled"
          value={counts.completed}
          icon="ri-checkbox-circle-line"
          tone="emerald"
        />
      </div>

      {/* Search and filters */}
      <div className="space-y-4 rounded-xl border border-(--border) bg-(--white) p-4">
        <div className="relative">
          <i
            className="ri-search-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-(--grey)"
            aria-hidden="true"
          />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order number, customer, email or phone..."
            aria-label="Search orders"
            className="h-11 w-full rounded-md border border-(--border) bg-(--white) pl-11 pr-4 text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {filterOptions.map((option) => {
            const isActive = filter === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => setFilter(option.value)}
                className={`flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-200 ${
                  isActive
                    ? "border-(--navy) bg-(--navy) text-(--white)"
                    : "border-(--border) bg-(--white) text-(--grey) hover:border-(--navy) hover:text-(--navy)"
                }`}
              >
                {option.label}
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    isActive
                      ? "bg-(--white)/20 text-(--white)"
                      : "bg-(--ivory) text-(--grey)"
                  }`}
                >
                  {filterCounts[option.value]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders table */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-(--white)">
        <div className="flex items-center justify-between border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              All Orders
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              {filteredOrders.length} order(s) found
            </p>
          </div>
        </div>

        {loading ? (
          <SkeletonTable rows={8} columns={6} />
        ) : filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-shopping-bag-3-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              {orders.length === 0 ? "No orders yet" : "No matching orders"}
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              {orders.length === 0
                ? "Customer orders will appear here when purchases are placed."
                : "Try another search or status filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-262.5 text-left text-[14px]">
                <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                  <tr>
                    <th className="px-5 py-4">Order</th>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4">Location</th>
                    <th className="px-5 py-4">Total</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--border)">
                  {filteredOrders.map((order) => {
                    const action = getNextAction(order.status);
                    const isUpdating = updatingId === order.id;
                    const isCancel = action?.next === "cancelled";

                    return (
                      <tr key={order.id}>
                        <td className="px-5 py-4">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="text-[15px] font-semibold text-(--navy) hover:underline"
                          >
                            {order.orderNumber}
                          </Link>

                          {order.inventoryReviewRequired && (
                            <span className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-amber-700">
                              <i className="ri-alert-line" aria-hidden="true" />
                              Inventory review
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-[15px] font-semibold text-(--black)">
                            {order.customerName}
                          </p>
                          <p className="mt-1 text-[12px] text-(--grey)">
                            {order.customerEmail}
                          </p>
                          <p className="mt-0.5 text-[12px] text-(--grey)">
                            {order.customerPhone}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-(--grey)">
                          {formatDate(order.createdAt)}
                        </td>

                        <td className="px-5 py-4 text-(--grey)">
                          {order.city}, {order.region}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                          {formatMoney(order.totalPesewas)}
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex flex-col items-start gap-2">
                            <span
                              className={`inline-block rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${statusStyles[order.status]}`}
                            >
                              {statusLabels[order.status]}
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${
                                order.paymentStatus === "paid"
                                  ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                                  : "border-amber-700/30 bg-amber-50 text-amber-700"
                              }`}
                            >
                              <i
                                className={
                                  order.paymentStatus === "paid"
                                    ? "ri-checkbox-circle-line"
                                    : "ri-time-line"
                                }
                                aria-hidden="true"
                              />
                              {order.paymentStatus === "paid"
                                ? "Payment confirmed"
                                : "Awaiting payment"}
                            </span>

                            {order.approvedAt && (
                              <span className="text-[10px] font-medium uppercase tracking-[0.04em] text-emerald-700">
                                Order approved
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <Link
                              to={`/admin/orders/${order.id}`}
                              title="View order"
                              aria-label={`View order ${order.orderNumber}`}
                              className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-(--white) text-(--navy) transition-colors hover:border-(--navy)"
                            >
                              <i
                                className="ri-eye-line text-[18px]"
                                aria-hidden="true"
                              />
                            </Link>

                            {action ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void updateStatus(order, action.next)
                                }
                                disabled={updatingId !== null}
                                className={`flex h-9 cursor-pointer items-center gap-2 whitespace-nowrap rounded-md px-3.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${
                                  isCancel
                                    ? "border border-(--border) bg-(--white) text-red-700 hover:border-red-700 hover:bg-red-50"
                                    : "bg-(--navy) text-(--white) hover:bg-[#061a33]"
                                }`}
                              >
                                <i
                                  className={`${
                                    isUpdating
                                      ? "ri-refresh-line"
                                      : action.icon
                                  } text-[16px]`}
                                  aria-hidden="true"
                                />
                                {isUpdating ? "Updating" : action.label}
                              </button>
                            ) : (
                              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-(--grey)/60">
                                No action
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-(--border) px-5 py-4 text-[13px] text-(--grey)">
              Showing {filteredOrders.length} of {orders.length} orders
            </div>
          </>
        )}
      </div>
    </div>
  );
};

type OrderStatProps = {
  label: string;
  value: number;
  icon: string;
  tone: "navy" | "amber" | "emerald";
};

const toneClasses: Record<
  OrderStatProps["tone"],
  { icon: string; value: string }
> = {
  navy: { icon: "text-(--navy)", value: "text-(--navy)" },
  amber: { icon: "text-amber-700", value: "text-amber-700" },
  emerald: { icon: "text-emerald-800", value: "text-emerald-800" },
};

const OrderStat = ({ label, value, icon, tone }: OrderStatProps) => (
  <div className="rounded-xl border border-(--border) bg-(--white) p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
        {label}
      </p>
      <span
        className={`flex size-10 shrink-0 items-center justify-center ${toneClasses[tone].icon}`}
      >
        <i className={`${icon} text-[20px]`} aria-hidden="true" />
      </span>
    </div>

    <h2
      className={`mt-4 font-display text-[28px] font-black leading-none tracking-[-0.03em] sm:text-[32px] ${toneClasses[tone].value}`}
    >
      {value}
    </h2>
  </div>
);

export default AdminOrders;