
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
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
  inventoryReviewRequired: boolean;
  createdAt: string;
};

type OrdersResponse = {
  orders: Order[];
};

type StatusFilter = "all" | OrderStatus;

const statusStyles: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-700",
  paid: "bg-green-50 text-green-700",
  processing: "bg-blue-50 text-blue-700",
  shipped: "bg-purple-50 text-purple-700",
  fulfilled: "bg-emerald-50 text-emerald-700",
  failed: "bg-red-50 text-red-700",
  cancelled: "bg-gray-100 text-gray-600",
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
      setError(
        err instanceof Error ? err.message : "Unable to load orders."
      );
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

      const matchesStatus =
        filter === "all" || order.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, search, filter]);

  const counts = useMemo(() => {
    return {
      total: orders.length,
      pending: orders.filter((order) => order.status === "pending").length,
      processing: orders.filter(
        (order) => order.status === "processing"
      ).length,
      completed: orders.filter(
        (order) => order.status === "fulfilled"
      ).length,
    };
  }, [orders]);

  const getNextAction = (status: OrderStatus) => {
    switch (status) {
      case "paid":
        return { label: "Start processing", next: "processing" as const };
      case "processing":
        return { label: "Mark as shipped", next: "shipped" as const };
      case "shipped":
        return { label: "Mark fulfilled", next: "fulfilled" as const };
      case "pending":
        return { label: "Cancel order", next: "cancelled" as const };
      default:
        return null;
    }
  };

  const updateStatus = async (
    order: Order,
    nextStatus: "processing" | "shipped" | "fulfilled" | "cancelled"
  ) => {
    const confirmation =
      nextStatus === "cancelled"
        ? `Cancel order ${order.orderNumber}? Its pending stock reservation will be released.`
        : `Change order ${order.orderNumber} to ${statusLabels[nextStatus]}?`;

    if (!window.confirm(confirmation)) return;

    setUpdatingId(order.id);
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

      setOrders((current) =>
        current.map((item) =>
          item.id === order.id ? data.order : item
        )
      );

      setSuccess(
        `Order ${order.orderNumber} updated to ${statusLabels[nextStatus]}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update order."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Store management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0b294d]">
            Orders
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage customer orders and track their fulfilment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <i className="ri-refresh-line" />
          Refresh orders
        </button>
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <OrderStat label="Total orders" value={counts.total} icon="ri-shopping-bag-3-line" />
        <OrderStat label="Pending orders" value={counts.pending} icon="ri-time-line" />
        <OrderStat label="Processing" value={counts.processing} icon="ri-settings-3-line" />
        <OrderStat label="Fulfilled" value={counts.completed} icon="ri-checkbox-circle-line" />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="space-y-4 border-b border-gray-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                All orders
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Search and manage orders placed in your store.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search order number or customer..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {filterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                className={`rounded-full px-3.5 py-2 text-xs font-semibold transition ${
                  filter === option.value
                    ? "bg-[#0b294d] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center text-sm text-gray-500">
            <i className="ri-loader-4-line mr-2 animate-spin text-lg" />
            Loading orders...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <i className="ri-shopping-bag-3-line text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-800">
              {orders.length === 0 ? "No orders yet" : "No matching orders"}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {orders.length === 0
                ? "Customer orders will appear here when purchases are placed."
                : "Try another search or status filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-262.5 text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Order</th>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Date</th>
                    <th className="px-5 py-4 font-semibold">Location</th>
                    <th className="px-5 py-4 font-semibold">Total</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredOrders.map((order) => {
                    const action = getNextAction(order.status);

                    return (
                      <tr key={order.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-4">
                          <Link
                            to={`/admin/orders/${order.id}`}
                            className="font-semibold text-[#0b294d] hover:underline"
                          >
                            {order.orderNumber}
                          </Link>
                          {order.inventoryReviewRequired && (
                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                              <i className="ri-alert-line" />
                              Inventory review
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-gray-900">
                            {order.customerName}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {order.customerEmail}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {order.customerPhone}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {formatDate(order.createdAt)}
                        </td>

                        <td className="px-5 py-4 text-sm text-gray-600">
                          {order.city}, {order.region}
                        </td>

                        <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                          {formatMoney(order.totalPesewas)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[order.status]}`}
                          >
                            {statusLabels[order.status]}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          {action ? (
                            <button
                              type="button"
                              onClick={() =>
                                void updateStatus(order, action.next)
                              }
                              disabled={updatingId === order.id}
                              className="whitespace-nowrap rounded-lg bg-[#0b294d] px-3 py-2 text-xs font-semibold text-white hover:bg-[#123d6b] disabled:opacity-50"
                            >
                              {updatingId === order.id
                                ? "Updating..."
                                : action.label}
                            </button>
                          ) : (
                            <span className="text-xs text-gray-400">
                              No action
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-500">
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
};

const OrderStat = ({ label, value, icon }: OrderStatProps) => (
  <div className="rounded-xl border border-gray-200 bg-white p-5">
    <div className="flex items-center justify-between">
      <p className="text-sm text-gray-500">{label}</p>
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-[#0b294d]">
        <i className={`${icon} text-xl`} />
      </span>
    </div>
    <p className="mt-4 text-2xl font-bold text-gray-900">{value}</p>
  </div>
);

export default AdminOrders;
