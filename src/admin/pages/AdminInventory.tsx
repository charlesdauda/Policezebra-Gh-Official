
import { useCallback, useEffect, useMemo, useState } from "react";
import { adminRequest } from "../services/api";

type InventoryVariant = {
  id: string;
  productId: string;
  color: string;
  size: string;
  sku: string;
  stockQuantity: number;
  active: boolean;
  updatedAt: string;
};

type InventoryItem = {
  variant: InventoryVariant;
  productName: string;
};

type InventoryResponse = {
  inventory: InventoryItem[];
  lowStockThreshold: number;
};

type StockFilter = "all" | "in-stock" | "low-stock" | "out-of-stock";

const AdminInventory = () => {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [stockValues, setStockValues] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadInventory = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<InventoryResponse>("/inventory");

      setInventory(data.inventory);
      setLowStockThreshold(data.lowStockThreshold ?? 5);

      setStockValues(
        Object.fromEntries(
          data.inventory.map(({ variant }) => [
            variant.id,
            String(variant.stockQuantity),
          ])
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load inventory."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const stats = useMemo(() => {
    const activeItems = inventory.filter(({ variant }) => variant.active);

    return {
      variants: activeItems.length,
      units: activeItems.reduce(
        (total, item) => total + item.variant.stockQuantity,
        0
      ),
      lowStock: activeItems.filter(
        ({ variant }) =>
          variant.stockQuantity > 0 &&
          variant.stockQuantity <= lowStockThreshold
      ).length,
      outOfStock: activeItems.filter(
        ({ variant }) => variant.stockQuantity === 0
      ).length,
    };
  }, [inventory, lowStockThreshold]);

  const filteredInventory = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inventory.filter(({ variant, productName }) => {
      const matchesSearch =
        !query ||
        productName.toLowerCase().includes(query) ||
        variant.sku.toLowerCase().includes(query) ||
        variant.color.toLowerCase().includes(query) ||
        variant.size.toLowerCase().includes(query);

      let matchesFilter = true;

      if (filter === "in-stock") {
        matchesFilter = variant.stockQuantity > lowStockThreshold;
      } else if (filter === "low-stock") {
        matchesFilter =
          variant.stockQuantity > 0 &&
          variant.stockQuantity <= lowStockThreshold;
      } else if (filter === "out-of-stock") {
        matchesFilter = variant.stockQuantity === 0;
      }

      return matchesSearch && matchesFilter;
    });
  }, [inventory, search, filter, lowStockThreshold]);

  const updateStock = async (variantId: string) => {
    const value = stockValues[variantId];
    const stockQuantity = Number(value);

    if (
      value.trim() === "" ||
      !Number.isInteger(stockQuantity) ||
      stockQuantity < 0 ||
      stockQuantity > 100000
    ) {
      setError("Enter a valid whole number between 0 and 100,000.");
      setSuccess("");
      return;
    }

    setUpdatingId(variantId);
    setError("");
    setSuccess("");

    try {
      const data = await adminRequest<{ variant: InventoryVariant }>(
        `/inventory/${variantId}`,
        {
          method: "PATCH",
          body: JSON.stringify({ stockQuantity }),
        }
      );

      setInventory((current) =>
        current.map((item) =>
          item.variant.id === variantId
            ? { ...item, variant: data.variant }
            : item
        )
      );

      setStockValues((current) => ({
        ...current,
        [variantId]: String(data.variant.stockQuantity),
      }));

      setSuccess("Stock quantity updated successfully.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update stock."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const getStockStatus = (quantity: number) => {
    if (quantity === 0) {
      return {
        label: "Out of stock",
        className: "bg-red-50 text-red-700",
      };
    }

    if (quantity <= lowStockThreshold) {
      return {
        label: "Low stock",
        className: "bg-amber-50 text-amber-700",
      };
    }

    return {
      label: "In stock",
      className: "bg-green-50 text-green-700",
    };
  };

  const filterOptions: { label: string; value: StockFilter }[] = [
    { label: "All stock", value: "all" },
    { label: "In stock", value: "in-stock" },
    { label: "Low stock", value: "low-stock" },
    { label: "Out of stock", value: "out-of-stock" },
  ];

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm text-gray-500">Store management</p>
          <h1 className="mt-1 text-2xl font-bold text-[#0b294d]">
            Inventory
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Monitor product variations, stock levels and SKUs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadInventory()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
        >
          <i className="ri-refresh-line" />
          Refresh inventory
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
        <StatCard
          label="Active variants"
          value={stats.variants}
          icon="ri-stack-line"
          iconClass="bg-blue-50 text-blue-700"
        />
        <StatCard
          label="Total available units"
          value={stats.units.toLocaleString()}
          icon="ri-archive-line"
          iconClass="bg-purple-50 text-purple-700"
        />
        <StatCard
          label="Low stock"
          value={stats.lowStock}
          icon="ri-alert-line"
          iconClass="bg-amber-50 text-amber-700"
        />
        <StatCard
          label="Out of stock"
          value={stats.outOfStock}
          icon="ri-error-warning-line"
          iconClass="bg-red-50 text-red-700"
        />
      </div>

      <div className="rounded-xl border border-gray-200 bg-white">
        <div className="space-y-4 border-b border-gray-100 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="font-semibold text-gray-900">
                Product inventory
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Low stock means {lowStockThreshold} units or fewer.
              </p>
            </div>

            <div className="relative w-full lg:max-w-sm">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search product, colour, size or SKU..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#0b294d]"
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
            Loading inventory...
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-4 text-center">
            <i className="ri-inbox-line text-4xl text-gray-300" />
            <h3 className="mt-3 font-semibold text-gray-800">
              {inventory.length === 0
                ? "No inventory yet"
                : "No matching inventory"}
            </h3>
            <p className="mt-1 max-w-sm text-sm text-gray-500">
              {inventory.length === 0
                ? "Product variations will appear here after you add products."
                : "Try changing your search or stock filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-212.5 text-left">
                <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Product</th>
                    <th className="px-5 py-4 font-semibold">Variation</th>
                    <th className="px-5 py-4 font-semibold">SKU</th>
                    <th className="px-5 py-4 font-semibold">Stock status</th>
                    <th className="px-5 py-4 font-semibold">Quantity</th>
                    <th className="px-5 py-4 text-right font-semibold">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-gray-100">
                  {filteredInventory.map(({ variant, productName }) => {
                    const status = getStockStatus(variant.stockQuantity);

                    return (
                      <tr key={variant.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-4">
                          <p className="font-semibold text-gray-900">
                            {productName}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {variant.active ? "Active variant" : "Inactive variant"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-medium text-gray-800">
                            {variant.color}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Size: {variant.size}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span className="rounded bg-gray-100 px-2 py-1 font-mono text-xs text-gray-600">
                            {variant.sku}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}
                          >
                            {status.label}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <input
                            type="number"
                            min="0"
                            max="100000"
                            step="1"
                            value={stockValues[variant.id] ?? ""}
                            onChange={(event) =>
                              setStockValues((current) => ({
                                ...current,
                                [variant.id]: event.target.value,
                              }))
                            }
                            aria-label={`Stock quantity for ${productName}, ${variant.color}, size ${variant.size}`}
                            className="w-24 rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#0b294d]"
                          />
                        </td>

                        <td className="px-5 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => void updateStock(variant.id)}
                            disabled={
                              updatingId === variant.id ||
                              !variant.active ||
                              stockValues[variant.id] ===
                                String(variant.stockQuantity)
                            }
                            className="rounded-lg bg-[#0b294d] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#123d6b] disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            {updatingId === variant.id ? (
                              <i className="ri-loader-4-line animate-spin" />
                            ) : (
                              "Save stock"
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-100 px-5 py-4 text-xs text-gray-500">
              Showing {filteredInventory.length} of {inventory.length} variants
            </div>
          </>
        )}
      </div>
    </div>
  );
};

type StatCardProps = {
  label: string;
  value: string | number;
  icon: string;
  iconClass: string;
};

const StatCard = ({ label, value, icon, iconClass }: StatCardProps) => (
  <div className="rounded-xl border border-gray-200 bg-white p-5">
    <div className="flex items-center justify-between">
      <p className="text-sm text-gray-500">{label}</p>
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${iconClass}`}>
        <i className={`${icon} text-xl`} />
      </span>
    </div>
    <p className="mt-4 text-2xl font-bold text-gray-900">{value}</p>
  </div>
);

export default AdminInventory;
