
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "../services/api";

type Customer = {
  id: string;
  name: string;
  email: string;
  phone: string;
  region: string;
  city: string;
  totalOrders: number;
  successfulOrders: number;
  totalSpentPesewas: number;
  lastOrderDate: string;
  latestOrderNumber: string;
};

type CustomersResponse = {
  customers: Customer[];
  totalCustomers: number;
};

const formatMoney = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
    minimumFractionDigits: 2,
  }).format(pesewas / 100);

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
  }).format(new Date(date));

const AdminCustomers = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<CustomersResponse>("/customers");
      setCustomers(data.customers);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load customers."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return customers.filter((customer) => {
      return (
        !query ||
        customer.name.toLowerCase().includes(query) ||
        customer.email.toLowerCase().includes(query) ||
        customer.phone.toLowerCase().includes(query) ||
        customer.city.toLowerCase().includes(query) ||
        customer.region.toLowerCase().includes(query)
      );
    });
  }, [customers, search]);

  const stats = useMemo(() => {
    return {
      total: customers.length,
      repeat: customers.filter((customer) => customer.totalOrders > 1).length,
      orders: customers.reduce(
        (total, customer) => total + customer.totalOrders,
        0
      ),
      revenue: customers.reduce(
        (total, customer) => total + customer.totalSpentPesewas,
        0
      ),
    };
  }, [customers]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Business management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0b294d]">
            Customers
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            View customer information and purchasing activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCustomers()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <i className="ri-refresh-line" />
          Refresh customers
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <CustomerStat
          label="Total customers"
          value={stats.total}
          icon="ri-group-line"
        />
        <CustomerStat
          label="Repeat customers"
          value={stats.repeat}
          icon="ri-user-heart-line"
        />
        <CustomerStat
          label="Total orders"
          value={stats.orders}
          icon="ri-shopping-bag-3-line"
        />
        <CustomerStat
          label="Customer revenue"
          value={formatMoney(stats.revenue)}
          icon="ri-money-dollar-circle-line"
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-gray-900">
              Customer directory
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Customers are grouped using their email addresses.
            </p>
          </div>

          <div className="relative w-full sm:max-w-sm">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email, phone or location..."
              className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#0b294d]"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-64 items-center justify-center text-sm text-gray-500">
            <i className="ri-loader-4-line mr-2 animate-spin text-lg" />
            Loading customers...
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <i className="ri-user-search-line text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-800">
              {customers.length === 0
                ? "No customers yet"
                : "No matching customers"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {customers.length === 0
                ? "Customers will appear here after they place orders."
                : "Try another search term."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-262.5 text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Contact</th>
                    <th className="px-5 py-4 font-semibold">Location</th>
                    <th className="px-5 py-4 font-semibold">Orders</th>
                    <th className="px-5 py-4 font-semibold">Total spent</th>
                    <th className="px-5 py-4 font-semibold">Last order</th>
                    <th className="px-5 py-4 font-semibold">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-gray-50/70">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0b294d]/10 text-sm font-bold text-[#0b294d]">
                            {customer.name
                              .split(" ")
                              .map((part) => part[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-gray-900">
                              {customer.name}
                            </p>
                            {customer.totalOrders > 1 && (
                              <span className="mt-1 inline-flex rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                                Repeat customer
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <a
                          href={`mailto:${customer.email}`}
                          className="block text-sm text-gray-800 hover:text-[#0b294d] hover:underline"
                        >
                          {customer.email}
                        </a>
                        <a
                          href={`tel:${customer.phone}`}
                          className="mt-1 block text-xs text-gray-500 hover:underline"
                        >
                          {customer.phone}
                        </a>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {customer.city}, {customer.region}
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-900">
                          {customer.totalOrders}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {customer.successfulOrders} successful
                        </p>
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                        {formatMoney(customer.totalSpentPesewas)}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {formatDate(customer.lastOrderDate)}
                      </td>

                      <td className="px-5 py-4">
                        <a
                          href={`https://wa.me/${customer.phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Contact on WhatsApp"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-green-50 text-green-700 transition hover:bg-green-100"
                        >
                          <i className="ri-whatsapp-line text-lg" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-500">
              Showing {filteredCustomers.length} of {customers.length} customers
            </div>
          </>
        )}
      </div>
    </div>
  );
};

const CustomerStat = ({
  label,
  value,
  icon,
}: {
  label: string;
  value: string | number;
  icon: string;
}) => (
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

export default AdminCustomers;
