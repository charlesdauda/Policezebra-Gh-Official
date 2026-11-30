
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "../services/api";

type PaymentStatus = "initialized" | "success" | "failed" | "abandoned";

type Payment = {
  id: string;
  orderId: string;
  paystackReference: string;
  transactionId: string | null;
  amountPesewas: number;
  currency: string;
  channel: string | null;
  status: PaymentStatus;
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

const statusLabels: Record<PaymentStatus, string> = {
  initialized: "Pending",
  success: "Successful",
  failed: "Failed",
  abandoned: "Abandoned",
};

const statusStyles: Record<PaymentStatus, string> = {
  initialized: "bg-amber-50 text-amber-700",
  success: "bg-green-50 text-green-700",
  failed: "bg-red-50 text-red-700",
  abandoned: "bg-gray-100 text-gray-600",
};

const filterOptions: { label: string; value: StatusFilter }[] = [
  { label: "All payments", value: "all" },
  { label: "Successful", value: "success" },
  { label: "Pending", value: "initialized" },
  { label: "Failed", value: "failed" },
  { label: "Abandoned", value: "abandoned" },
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

const AdminPayments = () => {
  const [records, setRecords] = useState<PaymentRecord[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");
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

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();

    return records.filter(({ payment, orderNumber, customerName, customerEmail }) => {
      const matchesSearch =
        !query ||
        payment.paystackReference.toLowerCase().includes(query) ||
        (payment.transactionId || "").toLowerCase().includes(query) ||
        orderNumber.toLowerCase().includes(query) ||
        customerName.toLowerCase().includes(query) ||
        customerEmail.toLowerCase().includes(query);

      const matchesStatus =
        filter === "all" || payment.status === filter;

      return matchesSearch && matchesStatus;
    });
  }, [records, search, filter]);

  const stats = useMemo(() => {
    const successful = records.filter(
      ({ payment }) => payment.status === "success"
    );

    return {
      total: records.length,
      successful: successful.length,
      pending: records.filter(
        ({ payment }) => payment.status === "initialized"
      ).length,
      failed: records.filter(
        ({ payment }) =>
          payment.status === "failed" || payment.status === "abandoned"
      ).length,
      revenue: successful.reduce(
        (total, { payment }) => total + payment.amountPesewas,
        0
      ),
    };
  }, [records]);

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Business management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0b294d]">
            Payments
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor Paystack transactions and payment activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPayments()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <i className="ri-refresh-line" />
          Refresh payments
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <PaymentStat
          label="Payment records"
          value={stats.total}
          icon="ri-wallet-3-line"
        />
        <PaymentStat
          label="Successful payments"
          value={stats.successful}
          icon="ri-checkbox-circle-line"
        />
        <PaymentStat
          label="Pending payments"
          value={stats.pending}
          icon="ri-time-line"
        />
        <PaymentStat
          label="Successful revenue"
          value={formatMoney(stats.revenue)}
          icon="ri-money-dollar-circle-line"
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="space-y-4 border-b border-gray-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Transaction history
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Latest payment records from your store.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, order or customer..."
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
            Loading payment records...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <i className="ri-wallet-3-line text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-800">
              {records.length === 0
                ? "No payment records yet"
                : "No matching payments"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {records.length === 0
                ? "Paystack transactions will appear here when customers make purchases."
                : "Try another search or payment status filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-275 text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Order</th>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Reference</th>
                    <th className="px-5 py-4 font-semibold">Transaction ID</th>
                    <th className="px-5 py-4 font-semibold">Channel</th>
                    <th className="px-5 py-4 font-semibold">Amount</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredRecords.map(({ payment, orderNumber, customerName, customerEmail }) => (
                    <tr key={payment.id} className="hover:bg-gray-50/70">
                      <td className="px-5 py-4">
                        <a
                          href={`/admin/orders/${payment.orderId}`}
                          className="font-semibold text-[#0b294d] hover:underline"
                        >
                          {orderNumber}
                        </a>
                      </td>

                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-gray-900">
                          {customerName}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {customerEmail}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-mono text-xs text-gray-600">
                          {payment.paystackReference}
                        </span>
                      </td>

                      <td className="px-5 py-4 font-mono text-xs text-gray-600">
                        {payment.transactionId || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {payment.channel || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm font-semibold text-gray-900">
                        {formatMoney(payment.amountPesewas, payment.currency)}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[payment.status]}`}
                        >
                          {statusLabels[payment.status]}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-600">
                        {formatDate(payment.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-500">
              Showing {filteredRecords.length} of {records.length} retrieved payment records
            </div>
          </>
        )}
      </div>

      <p className="text-xs text-gray-400">
        Revenue and payment statistics on this page are calculated from the
        retrieved records. Only payments marked successful are included in
        revenue.
      </p>
    </div>
  );
};

const PaymentStat = ({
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

export default AdminPayments;
