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

type CustomerFilter = "all" | "repeat" | "one-time";

const filterOptions: { label: string; value: CustomerFilter }[] = [
  { label: "All customers", value: "all" },
  { label: "Repeat", value: "repeat" },
  { label: "One-time", value: "one-time" },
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
  }).format(new Date(date));

const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

// Turns a local Ghana number (024...) into international format for wa.me
const getWhatsAppNumber = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `233${digits.slice(1)}`;
  return digits;
};

const AdminCustomers = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CustomerFilter>("all");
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
      const matchesSearch =
        !query ||
        customer.name.toLowerCase().includes(query) ||
        customer.email.toLowerCase().includes(query) ||
        customer.phone.toLowerCase().includes(query) ||
        customer.city.toLowerCase().includes(query) ||
        customer.region.toLowerCase().includes(query);

      const matchesFilter =
        filter === "all" ||
        (filter === "repeat" && customer.totalOrders > 1) ||
        (filter === "one-time" && customer.totalOrders <= 1);

      return matchesSearch && matchesFilter;
    });
  }, [customers, search, filter]);

  const stats = useMemo(
    () => ({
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
    }),
    [customers]
  );

  const filterCounts: Record<CustomerFilter, number> = {
    all: stats.total,
    repeat: stats.repeat,
    "one-time": stats.total - stats.repeat,
  };

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Business management
          </span>

          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Customers
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            View customer information and purchasing activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadCustomers()}
          disabled={loading}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-not-allowed disabled:opacity-60"
        >
          <i
            className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] leading-normal text-red-700"
        >
          <i className="ri-error-warning-line mt-0.5 text-[18px]" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-4">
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
            placeholder="Search name, email, phone or location..."
            aria-label="Search customers"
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

      {/* Customer table */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-(--white)">
        <div className="flex items-center justify-between border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Customer Directory
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              {filteredCustomers.length} customer(s) found. Customers are
              grouped by email address.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <i
              className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[15px] text-(--grey)">Loading customers...</p>
          </div>
        ) : filteredCustomers.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-user-search-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              {customers.length === 0
                ? "No customers yet"
                : "No matching customers"}
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              {customers.length === 0
                ? "Customers will appear here after they place orders."
                : "Try another search term or filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-262.5 text-left text-[14px]">
                <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                  <tr>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Contact</th>
                    <th className="px-5 py-4">Location</th>
                    <th className="px-5 py-4">Orders</th>
                    <th className="px-5 py-4">Total spent</th>
                    <th className="px-5 py-4">Last order</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--border)">
                  {filteredCustomers.map((customer) => (
                    <tr key={customer.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-11 shrink-0 items-center justify-center rounded-md border border-(--border) bg-(--ivory) text-[13px] font-bold text-(--navy)">
                            {getInitials(customer.name)}
                          </div>

                          <div>
                            <p className="text-[15px] font-semibold text-(--black)">
                              {customer.name}
                            </p>
                            {customer.totalOrders > 1 && (
                              <span className="mt-1 inline-block rounded-md border border-(--navy)/30 bg-(--navy)/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-(--navy)">
                                Repeat customer
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <a
                          href={`mailto:${customer.email}`}
                          className="block text-[14px] text-(--black) transition-colors hover:text-(--navy) hover:underline"
                        >
                          {customer.email}
                        </a>
                        <a
                          href={`tel:${customer.phone}`}
                          className="mt-1 block text-[12px] text-(--grey) transition-colors hover:text-(--navy) hover:underline"
                        >
                          {customer.phone}
                        </a>
                      </td>

                      <td className="px-5 py-4 text-(--grey)">
                        {customer.city}, {customer.region}
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-semibold text-(--black)">
                          {customer.totalOrders}
                        </p>
                        <p className="mt-1 text-[12px] text-(--grey)">
                          {customer.successfulOrders} successful
                        </p>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                        {formatMoney(customer.totalSpentPesewas)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-(--grey)">
                        {formatDate(customer.lastOrderDate)}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <a
                            href={`mailto:${customer.email}`}
                            title="Send email"
                            aria-label={`Email ${customer.name}`}
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-(--white) text-(--navy) transition-colors hover:border-(--navy)"
                          >
                            <i className="ri-mail-line text-[18px]" aria-hidden="true" />
                          </a>

                          <a
                            href={`https://wa.me/${getWhatsAppNumber(customer.phone)}`}
                            target="_blank"
                            rel="noreferrer"
                            title="Contact on WhatsApp"
                            aria-label={`Message ${customer.name} on WhatsApp`}
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-(--white) text-emerald-700 transition-colors hover:border-emerald-700 hover:bg-emerald-50"
                          >
                            <i className="ri-whatsapp-line text-[18px]" aria-hidden="true" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-(--border) px-5 py-4 text-[13px] text-(--grey)">
              Showing {filteredCustomers.length} of {customers.length} customers
            </div>
          </>
        )}
      </div>
    </div>
  );
};

type CustomerStatProps = {
  label: string;
  value: string | number;
  icon: string;
};

const CustomerStat = ({ label, value, icon }: CustomerStatProps) => (
  <div className="rounded-xl border border-(--border) bg-(--white) p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
        {label}
      </p>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-(--navy)/10 text-(--navy)">
        <i className={`${icon} text-[20px]`} aria-hidden="true" />
      </span>
    </div>

    <h2 className="mt-4 wrap-break-word font-display text-[28px] font-black leading-none tracking-[-0.03em] text-(--navy) sm:text-[32px]">
      {value}
    </h2>
  </div>
);

export default AdminCustomers;
