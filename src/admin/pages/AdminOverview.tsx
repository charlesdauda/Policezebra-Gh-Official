
import { useEffect, useState } from "react";
import { adminRequest } from "../services/api";

interface AdminOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  totalPesewas: number;
  status: string;
  createdAt: string;
}

interface LowStockItem {
  variant: {
    id: string;
    color: string;
    size: string;
    stockQuantity: number;
  };
  productName: string;
}

interface DashboardData {
  totalOrders: number;
  paidOrders: number;
  pendingOrders: number;
  verifiedRevenuePesewas: number;
  recentOrders: AdminOrder[];
  lowStock: LowStockItem[];
  inventoryReviewOrders: AdminOrder[];
}

const formatMoney = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
  }).format(pesewas / 100);

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function AdminOverview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const result = await adminRequest<DashboardData>("/dashboard");
      setData(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load dashboard information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  const stats = [
    {
      title: "Verified Revenue",
      value: formatMoney(data?.verifiedRevenuePesewas ?? 0),
      description: "Revenue from paid orders",
      icon: "ri-money-dollar-circle-line",
    },
    {
      title: "Total Orders",
      value: String(data?.totalOrders ?? 0),
      description: "All customer orders",
      icon: "ri-shopping-bag-3-line",
    },
    {
      title: "Paid Orders",
      value: String(data?.paidOrders ?? 0),
      description: "Successfully paid orders",
      icon: "ri-checkbox-circle-line",
    },
    {
      title: "Pending Orders",
      value: String(data?.pendingOrders ?? 0),
      description: "Awaiting payment",
      icon: "ri-time-line",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Page heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b9a98a]">
            Your business at a glance
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#0b294d]">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Here's what's happening with your store.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-[#0b294d] transition hover:bg-gray-50 disabled:opacity-50"
        >
          <i className="ri-refresh-line" />
          Refresh
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading && !data && (
        <div className="rounded-xl border border-gray-100 bg-white p-10 text-center text-sm text-gray-500">
          Loading your store information...
        </div>
      )}

      {/* Dashboard content */}
      {data && (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.title}
                className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#f4f0e8] text-xl text-[#0b294d]">
                    <i className={stat.icon} />
                  </span>
                </div>

                <h2 className="mt-5 text-2xl font-bold text-[#0b294d]">
                  {stat.value}
                </h2>

                <p className="mt-1 text-xs text-gray-400">
                  {stat.description}
                </p>
              </div>
            ))}
          </div>

          {/* Recent orders and low stock */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Recent orders */}
            <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm xl:col-span-2">
              <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5">
                <div>
                  <h3 className="font-bold text-[#0b294d]">Recent Orders</h3>
                  <p className="mt-1 text-xs text-gray-400">
                    Your latest customer activity
                  </p>
                </div>

                <a
                  href="/admin/orders"
                  className="text-sm font-semibold text-[#0b294d] hover:text-[#b9a98a]"
                >
                  View all <i className="ri-arrow-right-line" />
                </a>
              </div>

              {data.recentOrders.length === 0 ? (
                <div className="p-10 text-center text-sm text-gray-400">
                  No orders yet. New orders will appear here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#faf9f6] text-xs uppercase tracking-wide text-gray-400">
                      <tr>
                        <th className="px-5 py-4">Order</th>
                        <th className="px-5 py-4">Customer</th>
                        <th className="px-5 py-4">Date</th>
                        <th className="px-5 py-4">Amount</th>
                        <th className="px-5 py-4">Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-gray-100">
                      {data.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-[#0b294d]">
                            {order.orderNumber}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                            {order.customerName}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                            {formatDate(order.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 font-medium text-gray-700">
                            {formatMoney(order.totalPesewas)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium capitalize text-gray-600">
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Low stock */}
            <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
              <div className="border-b border-gray-100 px-5 py-5">
                <h3 className="font-bold text-[#0b294d]">Low Stock Alerts</h3>
                <p className="mt-1 text-xs text-gray-400">
                  Products that need restocking
                </p>
              </div>

              {data.lowStock.length === 0 ? (
                <div className="p-8 text-center text-sm text-gray-400">
                  No low-stock variants. Your inventory looks good.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {data.lowStock.slice(0, 7).map((item) => (
                    <div
                      key={item.variant.id}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0b294d]">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-xs text-gray-400">
                          {item.variant.color} · {item.variant.size}
                        </p>
                      </div>

                      <span className="whitespace-nowrap rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                        {item.variant.stockQuantity} left
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <a
                href="/admin/inventory"
                className="block border-t border-gray-100 px-5 py-4 text-sm font-semibold text-[#0b294d] hover:bg-gray-50"
              >
                Manage Inventory <i className="ri-arrow-right-line" />
              </a>
            </section>
          </div>

          {/* Inventory review notice */}
          {data.inventoryReviewOrders.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <div className="flex items-start gap-3">
                <i className="ri-alert-line mt-0.5 text-xl text-amber-600" />
                <div>
                  <h3 className="font-semibold text-amber-900">
                    Orders requiring inventory review
                  </h3>
                  <p className="mt-1 text-sm text-amber-800">
                    {data.inventoryReviewOrders.length} order(s) need an
                    inventory check before fulfilment.
                  </p>
                  <a
                    href="/admin/orders"
                    className="mt-3 inline-block text-sm font-bold text-amber-900 underline"
                  >
                    Review orders
                  </a>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}