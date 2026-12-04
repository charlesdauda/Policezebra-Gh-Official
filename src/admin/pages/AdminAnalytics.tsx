import { useCallback, useEffect, useState } from "react";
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

const statusColors: Record<string, string> = {
  pending: "bg-amber-500",
  paid: "bg-emerald-600",
  processing: "bg-(--navy)/70",
  shipped: "bg-(--navy)",
  fulfilled: "bg-emerald-800",
  failed: "bg-red-600",
  cancelled: "bg-gray-400",
};

const statusStyles: Record<string, string> = {
  pending: "border-amber-700/30 bg-amber-50 text-amber-700",
  paid: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  processing: "border-(--navy)/30 bg-white text-(--navy)",
  shipped: "border-(--navy)/30 bg-white text-(--navy)",
  fulfilled: "border-emerald-700/30 bg-emerald-50 text-emerald-800",
  failed: "border-red-700/30 bg-red-50 text-red-700",
  cancelled: "border-(--border) bg-white text-(--grey)",
};

export default function AdminAnalytics() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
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
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  const heading = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
          <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
          Business management
        </span>

        <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
          Analytics
        </h1>

        <p className="mt-3 text-[15px] text-(--grey)">
          Monitor your store performance and sales activity.
        </p>
      </div>

      <button
        type="button"
        onClick={() => void loadAnalytics()}
        disabled={loading}
        className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
      >
        <i
          className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        Refresh
      </button>
    </div>
  );

  const pageClass =
    "-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8";

  if (loading) {
    return (
      <div className={pageClass}>
        {heading}
        <div className="rounded-xl border border-(--border) bg-white p-12 text-center">
          <i
            className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
            aria-hidden="true"
          />
          <p className="mt-3 text-[15px] text-(--grey)">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={pageClass}>
        {heading}
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
        >
          <i className="ri-error-warning-line mt-0.5 text-[18px]" aria-hidden="true" />
          <span>{error || "Analytics data is unavailable."}</span>
        </div>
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

  return (
    <div className={pageClass}>
      {heading}

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
        <AnalyticsStat
          label="Total orders"
          value={data.summary.totalOrders.toLocaleString()}
          note="All order records"
          icon="ri-shopping-bag-3-line"
          tone="navy"
        />
        <AnalyticsStat
          label="Successful orders"
          value={data.summary.successfulOrders.toLocaleString()}
          note="Paid and completed order stages"
          icon="ri-checkbox-circle-line"
          tone="emerald"
        />
        <AnalyticsStat
          label="Total revenue"
          value={formatMoney(data.summary.totalRevenuePesewas)}
          note="From successful orders"
          icon="ri-money-dollar-circle-line"
          tone="navy"
        />
        <AnalyticsStat
          label="Average order value"
          value={formatMoney(data.summary.averageOrderValuePesewas)}
          note="Average per successful order"
          icon="ri-bar-chart-line"
          tone="navy"
        />
      </div>

      {/* Monthly revenue chart */}
      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="border-b border-(--border) px-5 py-5">
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">Monthly Revenue</h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Revenue generated over the last 12 calendar months
            </p>
          </div>

        {data.monthlyData.every((item) => item.revenuePesewas === 0) ? (
          <div className="flex h-48 items-center justify-center p-5 text-[14px] text-(--grey)">
            No revenue data available yet.
          </div>
        ) : (
          <div className="flex h-72 items-end gap-2 overflow-x-auto p-5 sm:gap-4">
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
                  <span className="mb-2 text-[10px] text-(--grey) sm:text-xs">
                    {item.revenuePesewas > 0
                      ? formatMoney(item.revenuePesewas)
                      : ""}
                  </span>
                  <div className="flex h-[75%] w-full items-end">
                    <div
                      title={`${item.label}: ${formatMoney(item.revenuePesewas)}`}
                      className="w-full rounded-t-md bg-(--navy) transition-opacity hover:opacity-75"
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="mt-2 text-[10px] text-(--grey) sm:text-xs">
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
        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="border-b border-(--border) px-5 py-5">
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">Order Status Breakdown</h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Distribution of all orders
            </p>
          </div>

          {totalStatusOrders === 0 ? (
            <p className="p-12 text-center text-[14px] text-(--grey)">
              No order records available.
            </p>
          ) : (
            <div className="space-y-4 p-5">
              {Object.entries(data.statusCounts).map(([status, count]) => (
                <div key={status}>
                  <div className="mb-2 flex justify-between text-[14px]">
                    <span className="text-(--grey)">
                      {formatStatus(status)}
                    </span>
                    <span className="font-semibold text-(--black)">
                      {count}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-(--border)">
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

        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="border-b border-(--border) px-5 py-5">
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">Best-Selling Products</h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Products ranked by quantity sold
            </p>
          </div>

          {data.topProducts.length === 0 ? (
            <p className="p-12 text-center text-[14px] text-(--grey)">
              No product sales available yet.
            </p>
          ) : (
            <div className="divide-y divide-(--border)">
              {data.topProducts.map((product, index) => (
                <div
                  key={product.productId}
                  className="flex items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-(--border) bg-white text-[13px] font-semibold text-(--navy)">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-(--black)">
                        {product.productName}
                      </p>
                      <p className="text-[12px] text-(--grey)">
                        {product.quantitySold} units sold
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-[14px] font-semibold text-(--navy)">
                    {formatMoney(product.revenuePesewas)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent orders */}
      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">Recent Orders</h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              Your latest order activity
            </p>
          </div>
          <Link
            to="/admin/orders"
            className="flex h-10 items-center rounded-md border-[1.5px] border-(--navy) px-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-white"
          >
            View all
          </Link>
        </div>

        {data.recentOrders.length === 0 ? (
          <p className="p-12 text-center text-[14px] text-(--grey)">
            No orders available yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-162.5 text-left text-[14px]">
              <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                <tr>
                  <th className="px-5 py-4">Order</th>
                  <th className="px-5 py-4">Customer</th>
                  <th className="px-5 py-4">Amount</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {data.recentOrders.map((order) => (
                  <tr key={order.id}>
                    <td className="px-5 py-4">
                      <Link
                        to={`/admin/orders/${order.id}`}
                        className="text-[15px] font-semibold text-(--navy) hover:underline"
                      >
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-5 py-4 font-semibold text-(--black)">
                      {order.customerName}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                      {formatMoney(order.totalPesewas)}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block rounded-md border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                          statusStyles[order.status] || statusStyles.cancelled
                        }`}
                      >
                        {formatStatus(order.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-(--grey)">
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

type AnalyticsStatProps = {
  label: string;
  value: string | number;
  note: string;
  icon: string;
  tone: "navy" | "amber" | "emerald";
};

const toneClasses: Record<AnalyticsStatProps["tone"], { icon: string; value: string }> = {
  navy: { icon: "text-(--navy)", value: "text-(--navy)" },
  amber: { icon: "text-amber-700", value: "text-amber-700" },
  emerald: { icon: "text-emerald-800", value: "text-emerald-800" },
};

const AnalyticsStat = ({ label, value, note, icon, tone }: AnalyticsStatProps) => (
  <div className="rounded-xl border border-(--border) bg-white p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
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
      className={`mt-4 wrap-break-word font-display text-[28px] font-black leading-none tracking-[-0.03em] sm:text-[32px] ${toneClasses[tone].value}`}
    >
      {value}
    </h2>
    <p className="mt-2 text-[13px] text-(--grey)">{note}</p>
  </div>
);