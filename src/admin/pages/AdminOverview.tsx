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

// Look only: picks a badge colour from the status text. Unknown statuses stay neutral.
const statusStyle = (status: string) => {
  const s = status.toLowerCase();
  if (s === "paid" || s === "fulfilled") return "bg-(--navy) text-(--white)";
  if (s === "failed" || s === "cancelled") return "border border-red-700/30 bg-red-50 text-red-700";
  return "border border-(--border) bg-(--ivory) text-(--grey)";
};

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

  const linkClass =
    "inline-flex items-center gap-1.5 border-b-2 border-(--navy) pb-0.5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors hover:text-(--black)";

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-8 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Page heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Your business at a glance
          </span>
          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Dashboard Overview
          </h1>
          <p className="mt-3 text-[15px] text-(--grey)">
            Here's what's happening with your store.
          </p>
        </div>

        <button
          onClick={loadDashboard}
          disabled={loading}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-wait disabled:opacity-60"
        >
          <i
            className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Error message */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
        >
          <i className="ri-error-warning-line mt-0.5 text-[18px]" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Loading */}
      {loading && !data && (
        <div className="rounded-xl border border-(--border) bg-(--white) p-10 text-center">
          <i
            className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
            aria-hidden="true"
          />
          <p className="mt-3 text-[15px] text-(--grey)">
            Loading your store information...
          </p>
        </div>
      )}

      {/* Dashboard content */}
      {data && (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
            {stats.map((stat) => (
              <div
                key={stat.title}
                className="rounded-xl border border-(--border) bg-(--white) p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6"
              >
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                    {stat.title}
                  </p>
                  <i
                    className={`${stat.icon} block text-[28px] leading-none text-(--navy)`}
                    aria-hidden="true"
                  />
                </div>

                <h2 className="mt-5 font-display text-[28px] font-black leading-none tracking-[-0.03em] text-(--navy) sm:text-[32px]">
                  {stat.value}
                </h2>

                <p className="mt-2 text-[13px] text-(--grey)">
                  {stat.description}
                </p>
              </div>
            ))}
          </div>

          {/* Recent orders and low stock */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            {/* Recent orders */}
            <section className="overflow-hidden rounded-xl border border-(--border) bg-(--white) xl:col-span-2">
              <div className="flex items-center justify-between gap-4 border-b border-(--border) px-5 py-5">
                <div>
                  <h3 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                    Recent Orders
                  </h3>
                  <p className="mt-1 text-[13px] text-(--grey)">
                    Your latest customer activity
                  </p>
                </div>

                <a href="/admin/orders" className={linkClass}>
                  View all <i className="ri-arrow-right-line" aria-hidden="true" />
                </a>
              </div>

              {data.recentOrders.length === 0 ? (
                <div className="p-10 text-center text-[15px] text-(--grey)">
                  No orders yet. New orders will appear here.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[14px]">
                    <thead className="bg-(--white) text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                      <tr>
                        <th className="px-5 py-4">Order</th>
                        <th className="px-5 py-4">Customer</th>
                        <th className="px-5 py-4">Date</th>
                        <th className="px-5 py-4">Amount</th>
                        <th className="px-5 py-4">Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-(--border)">
                      {data.recentOrders.map((order) => (
                        <tr key={order.id}>
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                            {order.orderNumber}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-(--black)">
                            {order.customerName}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-(--grey)">
                            {formatDate(order.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--black)">
                            {formatMoney(order.totalPesewas)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4">
                            <span
                              className={`inline-block rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${statusStyle(
                                order.status
                              )}`}
                            >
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
            <section className="flex flex-col overflow-hidden rounded-xl border border-(--border) bg-(--white)">
              <div className="border-b border-(--border) px-5 py-5">
                <h3 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                  Low Stock Alerts
                </h3>
                <p className="mt-1 text-[13px] text-(--grey)">
                  Products that need restocking
                </p>
              </div>

              {data.lowStock.length === 0 ? (
                <div className="flex-1 p-8 text-center text-[15px] text-(--grey)">
                  No low-stock variants. Your inventory looks good.
                </div>
              ) : (
                <div className="flex-1 divide-y divide-(--border)">
                  {data.lowStock.slice(0, 7).map((item) => (
                    <div
                      key={item.variant.id}
                      className="flex items-center justify-between gap-3 px-5 py-4"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold text-(--black)">
                          {item.productName}
                        </p>
                        <p className="mt-1 text-[13px] text-(--grey)">
                          {item.variant.color} · {item.variant.size}
                        </p>
                      </div>

                      <span className="whitespace-nowrap rounded-md border border-amber-700/30 bg-amber-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-800">
                        {item.variant.stockQuantity} left
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <a
                href="/admin/inventory"
                className="flex items-center justify-between border-t border-(--border) px-5 py-4 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy)"
              >
                Manage Inventory
                <i className="ri-arrow-right-line" aria-hidden="true" />
              </a>
            </section>
          </div>

          {/* Inventory review notice */}
          {data.inventoryReviewOrders.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-amber-700/30 bg-amber-50 p-5"
            >
              <div className="flex items-start gap-3">
                <i
                  className="ri-alert-line mt-0.5 text-[22px] text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="text-[16px] font-semibold uppercase tracking-[0.02em] text-amber-900">
                    Orders requiring inventory review
                  </h3>
                  <p className="mt-1 text-[14px] leading-normal text-amber-800">
                    {data.inventoryReviewOrders.length} order(s) need an
                    inventory check before fulfilment.
                  </p>
                  <a
                    href="/admin/orders"
                    className="mt-3 inline-block text-[13px] font-semibold uppercase tracking-[0.06em] text-amber-900 underline underline-offset-4"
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