import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { adminRequest } from "../services/api";

type PaymentStatus = "initialized" | "success" | "failed" | "abandoned";

type Payment = {
  id: string;
  orderId: string;
  paystackReference: string | null;
  transactionId: string | null;
  amountPesewas: number;
  currency: string;
  channel: string | null;
  status: PaymentStatus;
  source: "paystack" | "manual";
  createdAt: string;
};

type PaymentRecord = {
  payment: Payment;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  orderStatus: string;
};

type PaymentsResponse = {
  payments: PaymentRecord[];
};

type StatusFilter = "all" | PaymentStatus;
type SortOption = "newest" | "oldest" | "highest" | "lowest";

const PAGE_SIZE = 10;

const statusLabels: Record<PaymentStatus, string> = {
  initialized: "Pending",
  success: "Successful",
  failed: "Failed",
  abandoned: "Abandoned",
};

const statusStyles: Record<PaymentStatus, string> = {
  initialized: "border border-amber-700/30 bg-amber-50 text-amber-700",
  success: "border border-emerald-700/30 bg-emerald-50 text-emerald-800",
  failed: "border border-red-700/30 bg-red-50 text-red-700",
  abandoned: "border border-(--border) bg-white text-(--grey)",
};

const filterOptions: { label: string; value: StatusFilter }[] = [
  { label: "All payments", value: "all" },
  { label: "Successful", value: "success" },
  { label: "Pending", value: "initialized" },
  { label: "Failed", value: "failed" },
  { label: "Abandoned", value: "abandoned" },
];

const sortOptions: { label: string; value: SortOption }[] = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
  { label: "Highest amount", value: "highest" },
  { label: "Lowest amount", value: "lowest" },
];

const formatMoney = (pesewas: number, currency = "GHS") =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(pesewas / 100);

const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en-GH", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));

// Escapes a value for CSV and blocks spreadsheet formula injection
const toCsvCell = (value: string | number | null) => {
  let text = String(value ?? "");
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

const AdminPayments = () => {
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [channel, setChannel] = useState("all");
  const [sort, setSort] = useState<SortOption>("newest");
  const [page, setPage] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<PaymentsResponse>("/payments");
      setRecords(data.payments);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load payments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  // Go back to page 1 and close any open row when the view changes
  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [search, filter, channel, sort]);

  const channels = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .map(({ payment }) => payment.channel)
            .filter((item): item is string => Boolean(item))
        )
      ).sort(),
    [records]
  );

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    const result = records.filter(
      ({ payment, orderNumber, customerName, customerEmail }) => {
        const matchesSearch =
          !query ||
          (payment.paystackReference || "").toLowerCase().includes(query) ||
          (payment.transactionId || "").toLowerCase().includes(query) ||
          payment.source.toLowerCase().includes(query) ||
          orderNumber.toLowerCase().includes(query) ||
          customerName.toLowerCase().includes(query) ||
          customerEmail.toLowerCase().includes(query);

        const matchesStatus = filter === "all" || payment.status === filter;
        const matchesChannel = channel === "all" || payment.channel === channel;

        return matchesSearch && matchesStatus && matchesChannel;
      }
    );

    return [...result].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return (
            new Date(a.payment.createdAt).getTime() -
            new Date(b.payment.createdAt).getTime()
          );
        case "highest":
          return b.payment.amountPesewas - a.payment.amountPesewas;
        case "lowest":
          return a.payment.amountPesewas - b.payment.amountPesewas;
        default:
          return (
            new Date(b.payment.createdAt).getTime() -
            new Date(a.payment.createdAt).getTime()
          );
      }
    });
  }, [records, search, filter, channel, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;

  const pagedRecords = useMemo(
    () => filteredRecords.slice(pageStart, pageStart + PAGE_SIZE),
    [filteredRecords, pageStart]
  );

  const stats = useMemo(() => {
    const successful = records.filter(
      ({ payment }) => payment.status === "success"
    );

    return {
      total: records.length,
      successful: successful.length,
      pending: records.filter(({ payment }) => payment.status === "initialized")
        .length,
      revenue: successful.reduce(
        (total, { payment }) => total + payment.amountPesewas,
        0
      ),
    };
  }, [records]);

  const filterCounts = useMemo(() => {
    const result: Record<StatusFilter, number> = {
      all: records.length,
      success: 0,
      initialized: 0,
      failed: 0,
      abandoned: 0,
    };

    records.forEach(({ payment }) => {
      result[payment.status] += 1;
    });

    return result;
  }, [records]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      setError("Unable to copy to the clipboard. Please copy it manually.");
    }
  };

  const exportCsv = () => {
    const headers = [
      "Order",
      "Customer",
      "Email",
      "Phone",
      "Payment Source",
      "Reference",
      "Transaction ID",
      "Channel",
      "Currency",
      "Amount",
      "Status",
      "Date",
    ];

    const rows = filteredRecords.map(
      ({ payment, orderNumber, customerName, customerEmail, customerPhone }) => [
        orderNumber,
        customerName,
        customerEmail,
        customerPhone,
        payment.source === "manual" ? "Manual Confirmation" : "Paystack",
        payment.paystackReference || "",
        payment.transactionId || "",
        payment.source === "manual"
          ? "Manual Confirmation"
          : payment.channel || "",
        payment.currency,
        (payment.amountPesewas / 100).toFixed(2),
        statusLabels[payment.status],
        new Date(payment.createdAt).toISOString(),
      ]
    );

    const csv = [headers, ...rows]
      .map((row) => row.map(toCsvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const hasActiveFilters =
    search.trim() !== "" || filter !== "all" || channel !== "all";

  const clearFilters = () => {
    setSearch("");
    setFilter("all");
    setChannel("all");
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
            Payments
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            Monitor Paystack transactions and manually confirmed payments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPayments()}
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
        <PaymentStat
          label="Payment records"
          value={stats.total}
          icon="ri-wallet-3-line"
          tone="navy"
        />
        <PaymentStat
          label="Successful"
          value={stats.successful}
          icon="ri-checkbox-circle-line"
          tone="emerald"
        />
        <PaymentStat
          label="Pending"
          value={stats.pending}
          icon="ri-time-line"
          tone="amber"
        />
        <PaymentStat
          label="Successful revenue"
          value={formatMoney(stats.revenue)}
          icon="ri-money-dollar-circle-line"
          tone="navy"
        />
      </div>

      {/* Search, dropdowns and filters */}
      <div className="space-y-4 rounded-xl border border-(--border) bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <i
              className="ri-search-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-(--grey)"
              aria-hidden="true"
            />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search reference, transaction ID, order or customer..."
              aria-label="Search payments"
              className="h-11 w-full rounded-md border border-(--border) bg-white pl-11 pr-4 text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
            />
          </div>

          <div className="relative lg:w-48">
            <select
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
              aria-label="Filter by payment channel"
              className="h-11 w-full cursor-pointer appearance-none rounded-md border border-(--border) bg-white pl-4 pr-10 text-[15px] capitalize text-(--black) outline-none transition-colors focus:border-(--navy)"
            >
              <option value="all">All channels</option>
              {channels.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <i
              className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[20px] text-(--black)"
              aria-hidden="true"
            />
          </div>

          <div className="relative lg:w-52">
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
              aria-label="Sort payments"
              className="h-11 w-full cursor-pointer appearance-none rounded-md border border-(--border) bg-white pl-4 pr-10 text-[15px] text-(--black) outline-none transition-colors focus:border-(--navy)"
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <i
              className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[20px] text-(--black)"
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
                    : "border-(--border) bg-white text-(--grey) hover:border-(--navy) hover:text-(--navy)"
                }`}
              >
                {option.label}
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    isActive
                      ? "bg-white/20 text-(--white)"
                      : "bg-white text-(--grey)"
                  }`}
                >
                  {filterCounts[option.value]}
                </span>
              </button>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="flex h-9 cursor-pointer items-center gap-1.5 px-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-(--grey) transition-colors hover:text-(--navy)"
            >
              <i className="ri-close-line text-[16px]" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Transaction history */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Transaction History
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              {filteredRecords.length} payment(s) found
            </p>
          </div>

          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || filteredRecords.length === 0}
            className="flex h-10 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-4 text-[12px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-not-allowed disabled:opacity-50"
          >
            <i className="ri-download-2-line text-[16px]" aria-hidden="true" />
            Export CSV
          </button>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <i
              className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[15px] text-(--grey)">
              Loading payment records...
            </p>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-wallet-3-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              {records.length === 0
                ? "No payment records yet"
                : "No matching payments"}
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              {records.length === 0
                ? "Payment transactions and manual confirmations will appear here when orders are paid."
                : "Try another search, channel or payment status filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-275 text-left text-[14px]">
                <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                  <tr>
                    <th className="px-5 py-4">Order</th>
                    <th className="px-5 py-4">Customer</th>
                    <th className="px-5 py-4">Reference</th>
                    <th className="px-5 py-4">Channel</th>
                    <th className="px-5 py-4">Amount</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Date</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--border)">
                  {pagedRecords.map((record) => {
                    const {
                      payment,
                      orderNumber,
                      customerName,
                      customerEmail,
                      customerPhone,
                      orderStatus,
                    } = record;
                    const isExpanded = expandedId === payment.id;
                    const refKey = `ref-${payment.id}`;
                    const txnKey = `txn-${payment.id}`;

                    return (
                      <Fragment key={payment.id}>
                        <tr className={isExpanded ? "bg-white" : ""}>
                          <td className="px-5 py-4">
                            <Link
                              to={`/admin/orders/${payment.orderId}`}
                              className="text-[15px] font-semibold text-(--navy) hover:underline"
                            >
                              {orderNumber}
                            </Link>
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-[15px] font-semibold text-(--black)">
                              {customerName}
                            </p>
                            <p className="mt-1 text-[12px] text-(--grey)">
                              {customerEmail}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            {payment.paystackReference ? (
                              <span className="inline-block max-w-48 truncate rounded-md border border-(--border) bg-white px-2.5 py-1 align-middle font-mono text-[11px] text-(--grey)">
                                {payment.paystackReference}
                              </span>
                            ) : (
                              <span className="text-[12px] text-(--grey)">—</span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-(--grey)">
                            {payment.source === "manual"
                              ? "Manual Confirmation"
                              : payment.channel || "Paystack"}
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                            {formatMoney(payment.amountPesewas, payment.currency)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${statusStyles[payment.status]}`}
                            >
                              {statusLabels[payment.status]}
                            </span>
                          </td>

                          <td className="whitespace-nowrap px-5 py-4 text-(--grey)">
                            {formatDate(payment.createdAt)}
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center justify-center gap-2">
                              <Link
                                to={`/admin/orders/${payment.orderId}`}
                                title="View order"
                                aria-label={`View order ${orderNumber}`}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-white text-(--navy) transition-colors hover:border-(--navy)"
                              >
                                <i className="ri-eye-line text-[18px]" aria-hidden="true" />
                              </Link>

                              <button
                                type="button"
                                title={isExpanded ? "Hide details" : "Show details"}
                                aria-label={`${isExpanded ? "Hide" : "Show"} details for ${orderNumber}`}
                                aria-expanded={isExpanded}
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : payment.id)
                                }
                                className={`flex size-9 cursor-pointer items-center justify-center rounded-md border bg-white text-(--navy) transition-colors ${
                                  isExpanded
                                    ? "border-(--navy)"
                                    : "border-(--border) hover:border-(--navy)"
                                }`}
                              >
                                <i
                                  className={`ri-arrow-down-s-line text-[20px] transition-transform duration-200 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-white">
                            <td colSpan={8} className="px-5 pb-6 pt-1">
                              <div className="grid grid-cols-1 gap-x-8 gap-y-5 rounded-md border border-(--border) bg-white p-5 sm:grid-cols-2 xl:grid-cols-3">
                                <DetailItem
                                  label={
                                    payment.source === "manual"
                                      ? "Payment confirmation"
                                      : "Paystack reference"
                                  }
                                >
                                  {payment.paystackReference ? (
                                    <CopyValue
                                      value={payment.paystackReference}
                                      copied={copiedKey === refKey}
                                      onCopy={() =>
                                        void copyText(
                                          refKey,
                                          payment.paystackReference!
                                        )
                                      }
                                    />
                                  ) : (
                                    <span className="text-[14px] font-semibold text-(--black)">
                                      Manually confirmed by admin
                                    </span>
                                  )}
                                </DetailItem>

                                <DetailItem label="Transaction ID">
                                  {payment.transactionId ? (
                                    <CopyValue
                                      value={payment.transactionId}
                                      copied={copiedKey === txnKey}
                                      onCopy={() =>
                                        void copyText(
                                          txnKey,
                                          payment.transactionId as string
                                        )
                                      }
                                    />
                                  ) : (
                                    <span className="text-[14px] text-(--grey)">
                                      Not available yet
                                    </span>
                                  )}
                                </DetailItem>

                                <DetailItem label="Payment source">
                                  <span className="text-[14px] font-semibold text-(--black)">
                                    {payment.source === "manual"
                                      ? "Manual Confirmation"
                                      : "Paystack"}
                                  </span>
                                </DetailItem>

                                <DetailItem label="Order status">
                                  <span className="text-[14px] font-semibold capitalize text-(--black)">
                                    {orderStatus}
                                  </span>
                                </DetailItem>

                                <DetailItem label="Customer phone">
                                  {customerPhone ? (
                                    <a
                                      href={`tel:${customerPhone}`}
                                      className="text-[14px] font-semibold text-(--black) transition-colors hover:text-(--navy) hover:underline"
                                    >
                                      {customerPhone}
                                    </a>
                                  ) : (
                                    <span className="text-[14px] text-(--grey)">—</span>
                                  )}
                                </DetailItem>

                                <DetailItem label="Currency">
                                  <span className="text-[14px] font-semibold text-(--black)">
                                    {payment.currency}
                                  </span>
                                </DetailItem>

                                <DetailItem label="Created">
                                  <span className="text-[14px] font-semibold text-(--black)">
                                    {formatDate(payment.createdAt)}
                                  </span>
                                </DetailItem>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Footer and pagination */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-(--border) px-5 py-4">
              <p className="text-[13px] text-(--grey)">
                Showing {pageStart + 1}–{pageStart + pagedRecords.length} of{" "}
                {filteredRecords.length} payments
                {filteredRecords.length !== records.length &&
                  ` (${records.length} retrieved in total)`}
              </p>

              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPage(currentPage - 1)}
                    disabled={currentPage === 1}
                    aria-label="Previous page"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-white text-(--navy) transition-colors hover:border-(--navy) disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <i className="ri-arrow-left-s-line text-[20px]" aria-hidden="true" />
                  </button>

                  <span className="min-w-24 text-center text-[12px] font-semibold uppercase tracking-[0.06em] text-(--black)">
                    Page {currentPage} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPage(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    aria-label="Next page"
                    className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-white text-(--navy) transition-colors hover:border-(--navy) disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <i className="ri-arrow-right-s-line text-[20px]" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <p className="text-[13px] text-(--grey)">
        Revenue and payment statistics on this page are calculated from the
        retrieved records. Only payments marked successful are included in
        revenue.
      </p>
    </div>
  );
};

type DetailItemProps = {
  label: string;
  children: React.ReactNode;
};

const DetailItem = ({ label, children }: DetailItemProps) => (
  <div className="min-w-0">
    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
      {label}
    </p>
    <div className="mt-1.5">{children}</div>
  </div>
);

type CopyValueProps = {
  value: string;
  copied: boolean;
  onCopy: () => void;
};

const CopyValue = ({ value, copied, onCopy }: CopyValueProps) => (
  <div className="flex items-center gap-2">
    <span className="min-w-0 break-all rounded-md border border-(--border) bg-white px-2.5 py-1 font-mono text-[12px] text-(--black)">
      {value}
    </span>

    <button
      type="button"
      onClick={onCopy}
      title="Copy"
      aria-label={`Copy ${value}`}
      className={`flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md border bg-white transition-colors ${
        copied
          ? "border-emerald-700 text-emerald-700"
          : "border-(--border) text-(--navy) hover:border-(--navy)"
      }`}
    >
      <i
        className={`${copied ? "ri-check-line" : "ri-file-copy-line"} text-[16px]`}
        aria-hidden="true"
      />
    </button>
  </div>
);

type PaymentStatProps = {
  label: string;
  value: string | number;
  icon: string;
  tone: "navy" | "amber" | "emerald";
};

const toneClasses: Record<PaymentStatProps["tone"], { icon: string; value: string }> = {
  navy: { icon: "bg-(--navy)/10 text-(--navy)", value: "text-(--navy)" },
  amber: { icon: "bg-amber-50 text-amber-700", value: "text-amber-700" },
  emerald: { icon: "bg-emerald-50 text-emerald-800", value: "text-emerald-800" },
};

const PaymentStat = ({ label, value, icon, tone }: PaymentStatProps) => (
  <div className="rounded-xl border border-(--border) bg-white p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
    <div className="flex items-center justify-between gap-3">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
        {label}
      </p>
      <span
        className={`flex size-10 shrink-0 items-center justify-center rounded-md ${toneClasses[tone].icon}`}
      >
        <i className={`${icon} text-[20px]`} aria-hidden="true" />
      </span>
    </div>

    <h2
      className={`mt-4 wrap-break-word font-display text-[28px] font-black leading-none tracking-[-0.03em] sm:text-[32px] ${toneClasses[tone].value}`}
    >
      {value}
    </h2>
  </div>
);

export default AdminPayments;