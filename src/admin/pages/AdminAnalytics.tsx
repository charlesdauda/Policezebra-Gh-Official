
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminRequest } from "../services/api";

type AnalyticsData = {
  summary: {
    totalOrders: number;
    successfulOrders: number;
    totalRevenuePesewas: number;
    averageOrderValuePesewas: number;
  };
  statusCounts: Record<string, number>;
  monthlyData: {
    year: number;
    month: number;
    label: string;
    revenuePesewas: number;
    orders: number;
  }[];
  topProducts: {
    productId: string;
    productName: string;
    quantitySold: number;
    revenuePesewas: number;
  }[];
  recentOrders: {
    id: string;
    orderNumber: string;
    customerName: string;
    totalPesewas: number;
    status: string;
    createdAt: string;
  }[];
};

const formatMoney = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    maximumFractionDigits: 2,
  }).format(pesewas / 100);

const formatStatus = (status: string) =>
  status.charAt(0).toUpperCase() + status.slice(1);

export default function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadAnalytics = async () => {
      try {
        setLoading(true);
        setError("");
        const result = await adminRequest<AnalyticsData>("/analytics");
        setData(result);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load analytics."
        );
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-75 items-center justify-center">
        <p className="text-sm text-gray-500">Loading analytics...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5">
        <p className="font-medium text-red-700">
          {error || "Analytics data is unavailable."}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="mt-3 text-sm font-semibold text-red-700 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  const maxRevenue = Math.max(
    ...data.monthlyData.map((item) => item.revenuePesewas),
    1
  );

  const totalStatusOrders = Object.values(data.statusCounts).reduce(
    (total, count) => total + count,
    0
  );

  const statusColors: Record<string, string> = {
    pending: "bg-amber-500",
    paid: "bg-blue-500",
    processing: "bg-indigo-500",
    shipped: "bg-purple-500",
    fulfilled: "bg-green-500",
    failed: "bg-red-500",
    cancelled: "bg-gray-400",
  };

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="text-2xl font-bold text-[#0b294d]">Analytics</h1>
        <p className="mt-1 text-sm text-gray-500">
          Monitor your store performance and sales activity.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total Orders</p>
          <h2 className="mt-2 text-2xl font-bold text-[#0b294d]">
            {data.summary.totalOrders.toLocaleString()}
          </h2>
          <p className="mt-2 text-xs text-gray-400">All order records</p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Successful Orders</p>
          <h2 className="mt-2 text-2xl font-bold text-green-600">
            {data.summary.successfulOrders.toLocaleString()}
          </h2>
          <p className="mt-2 text-xs text-gray-400">
            Paid and completed order stages
          </p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Total Revenue</p>
          <h2 className="mt-2 text-2xl font-bold text-[#0b294d]">
            {formatMoney(data.summary.totalRevenuePesewas)}
          </h2>
          <p className="mt-2 text-xs text-gray-400">
            From successful orders
          </p>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <p className="text-sm text-gray-500">Average Order Value</p>
          <h2 className="mt-2 text-2xl font-bold text-[#0b294d]">
            {formatMoney(data.summary.averageOrderValuePesewas)}
          </h2>
          <p className="mt-2 text-xs text-gray-400">
            Average per successful order
          </p>
        </div>
      </div>

      {/* Monthly revenue chart */}
      <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-6">
          <h2 className="font-bold text-[#0b294d]">Monthly Revenue</h2>
          <p className="mt-1 text-xs text-gray-500">
            Revenue generated over the last 12 calendar months
          </p>
        </div>

        {data.monthlyData.every((item) => item.revenuePesewas === 0) ? (
          <div className="flex h-48 items-center justify-center text-sm text-gray-400">
            No revenue data available yet.
          </div>
        ) : (
          <div className="flex h-64 items-end gap-2 overflow-x-auto pb-2 sm:gap-4">
            {data.monthlyData.map((item) => {
              const height = Math.max(
                (item.revenuePesewas / maxRevenue) * 100,
                item.revenuePesewas > 0 ? 3 : 0
              );

              return (
                <div
                  key={`${item.year}-${item.month}`}
                  className="flex h-full min-w-9.5 flex-1 flex-col items-center justify-end"
                >
                  <span className="mb-2 text-[10px] text-gray-500 sm:text-xs">
                    {item.revenuePesewas > 0
                      ? formatMoney(item.revenuePesewas)
                      : ""}
                  </span>
                  <div className="flex h-[75%] w-full items-end">
                    <div
                      title={`${item.label}: ${formatMoney(item.revenuePesewas)}`}
                      className="w-full rounded-t-md bg-[#0b294d] transition-all hover:bg-[#b9a98a]"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="mt-2 text-[10px] text-gray-500 sm:text-xs">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Order statuses and top products */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#0b294d]">Order Status Breakdown</h2>
          <p className="mt-1 text-xs text-gray-500">
            Distribution of all orders
          </p>

          {totalStatusOrders === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">
              No order records available.
            </p>
          ) : (
            <div className="mt-6 space-y-4">
              {Object.entries(data.statusCounts).map(([status, count]) => (
                <div key={status}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-gray-600">
                      {formatStatus(status)}
                    </span>
                    <span className="font-semibold text-[#0b294d]">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${
                        statusColors[status] || "bg-gray-400"
                      }`}
                      style={{
                        width: `${(count / totalStatusOrders) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-[#0b294d]">Best-Selling Products</h2>
          <p className="mt-1 text-xs text-gray-500">
            Products ranked by quantity sold
          </p>

          {data.topProducts.length === 0 ? (
            <p className="py-12 text-center text-sm text-gray-400">
              No product sales available yet.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {data.topProducts.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center justify-between gap-3 border-b border-gray-100 pb-3 last:border-0"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f7f5f0] text-sm font-bold text-[#0b294d]">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-800">
                        {product.productName}
                      </p>
                      <p className="text-xs text-gray-500">
                        {product.quantitySold} units sold
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold text-[#0b294d]">
                    {formatMoney(product.revenuePesewas)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent orders */}
      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between p-5">
          <div>
            <h2 className="font-bold text-[#0b294d]">Recent Orders</h2>
            <p className="mt-1 text-xs text-gray-500">
              Your latest order activity
            </p>
          </div>
          <Link
            to="/admin/orders"
            className="text-sm font-semibold text-[#0b294d] hover:underline"
          >
            View all
          </Link>
        </div>

        {data.recentOrders.length === 0 ? (
          <p className="px-5 pb-6 text-sm text-gray-400">
            No orders available yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-162.5 text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.recentOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="px-5 py-4">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="font-semibold text-[#0b294d] hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-4 text-gray-600">
                      {order.customerName}
                    </td>
                    <td className="px-5 py-4 font-medium text-gray-800">
                      {formatMoney(order.totalPesewas)}
                    </td>
                    <td className="px-5 py-4">
                      <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
                        {formatStatus(order.status)}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-gray-500">
                      {new Date(order.createdAt).toLocaleDateString("en-GH")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
