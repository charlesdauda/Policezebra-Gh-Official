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

  const matchesStockFilter = useCallback(
    (quantity: number, value: StockFilter) => {
      if (value === "in-stock") return quantity > lowStockThreshold;
      if (value === "low-stock")
        return quantity > 0 && quantity <= lowStockThreshold;
      if (value === "out-of-stock") return quantity === 0;
      return true;
    },
    [lowStockThreshold]
  );

  const filterCounts = useMemo(
    () => ({
      all: inventory.length,
      "in-stock": inventory.filter(({ variant }) =>
        matchesStockFilter(variant.stockQuantity, "in-stock")
      ).length,
      "low-stock": inventory.filter(({ variant }) =>
        matchesStockFilter(variant.stockQuantity, "low-stock")
      ).length,
      "out-of-stock": inventory.filter(({ variant }) =>
        matchesStockFilter(variant.stockQuantity, "out-of-stock")
      ).length,
    }),
    [inventory, matchesStockFilter]
  );

  const filteredInventory = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inventory.filter(({ variant, productName }) => {
      const matchesSearch =
        !query ||
        productName.toLowerCase().includes(query) ||
        variant.sku.toLowerCase().includes(query) ||
        variant.color.toLowerCase().includes(query) ||
        variant.size.toLowerCase().includes(query);

      return matchesSearch && matchesStockFilter(variant.stockQuantity, filter);
    });
  }, [inventory, search, filter, matchesStockFilter]);

  const updateStock = async (variantId: string) => {
    const value = stockValues[variantId] ?? "";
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
        className: "border border-red-700/30 bg-red-50 text-red-700",
      };
    }

    if (quantity <= lowStockThreshold) {
      return {
        label: "Low stock",
        className: "border border-amber-700/30 bg-amber-50 text-amber-700",
      };
    }

    return {
      label: "In stock",
      className: "border border-emerald-700/30 bg-emerald-50 text-emerald-800",
    };
  };

  const filterOptions: { label: string; value: StockFilter }[] = [
    { label: "All stock", value: "all" },
    { label: "In stock", value: "in-stock" },
    { label: "Low stock", value: "low-stock" },
    { label: "Out of stock", value: "out-of-stock" },
  ];

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Store management
          </span>

          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Inventory
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            Monitor product variations, stock levels and SKUs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadInventory()}
          disabled={loading || updatingId !== null}
          className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-not-allowed disabled:opacity-60"
        >
          <i
            className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {/* Success */}
      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-[14px] leading-normal text-emerald-800"
        >
          <i className="ri-checkbox-circle-line mt-0.5 text-[18px]" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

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
        <StatCard
          label="Active variants"
          value={stats.variants}
          icon="ri-stack-line"
          tone="navy"
        />
        <StatCard
          label="Total units"
          value={stats.units.toLocaleString()}
          icon="ri-archive-line"
          tone="navy"
        />
        <StatCard
          label="Low stock"
          value={stats.lowStock}
          icon="ri-alert-line"
          tone="amber"
        />
        <StatCard
          label="Out of stock"
          value={stats.outOfStock}
          icon="ri-error-warning-line"
          tone="red"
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
            placeholder="Search product, colour, size or SKU..."
            aria-label="Search inventory"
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

      {/* Inventory table */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-(--white)">
        <div className="flex items-center justify-between border-b border-(--border) px-5 py-5">
          <div>
            <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              Product Inventory
            </h2>
            <p className="mt-1 text-[13px] text-(--grey)">
              {filteredInventory.length} variant(s) found. Low stock means{" "}
              {lowStockThreshold} units or fewer.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <i
              className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[15px] text-(--grey)">Loading inventory...</p>
          </div>
        ) : filteredInventory.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-inbox-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              {inventory.length === 0
                ? "No inventory yet"
                : "No matching inventory"}
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              {inventory.length === 0
                ? "Product variations will appear here after you add products."
                : "Try changing your search or stock filter."}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-225 text-left text-[14px]">
                <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                  <tr>
                    <th className="px-5 py-4">Product</th>
                    <th className="px-5 py-4">Variation</th>
                    <th className="px-5 py-4">SKU</th>
                    <th className="px-5 py-4">Status</th>
                    <th className="px-5 py-4">Quantity</th>
                    <th className="px-5 py-4 text-center">Actions</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-(--border)">
                  {filteredInventory.map(({ variant, productName }) => {
                    const status = getStockStatus(variant.stockQuantity);
                    const isUpdating = updatingId === variant.id;
                    const isDirty =
                      stockValues[variant.id] !== String(variant.stockQuantity);

                    return (
                      <tr key={variant.id}>
                        <td className="px-5 py-4">
                          <p className="text-[15px] font-semibold text-(--black)">
                            {productName}
                          </p>
                          <p className="mt-1 text-[12px] text-(--grey)">
                            {variant.active ? "Active variant" : "Inactive variant"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-[14px] font-semibold text-(--black)">
                            {variant.color}
                          </p>
                          <p className="mt-1 text-[12px] text-(--grey)">
                            Size: {variant.size}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <span className="inline-block rounded-md border border-(--border) bg-(--ivory) px-2.5 py-1 font-mono text-[11px] text-(--grey)">
                            {variant.sku}
                          </span>
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-block rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${status.className}`}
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
                            disabled={!variant.active || isUpdating}
                            onChange={(event) =>
                              setStockValues((current) => ({
                                ...current,
                                [variant.id]: event.target.value,
                              }))
                            }
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && isDirty) {
                                void updateStock(variant.id);
                              }
                            }}
                            aria-label={`Stock quantity for ${productName}, ${variant.color}, size ${variant.size}`}
                            className={`h-10 w-24 rounded-md border bg-(--white) px-3 text-[14px] font-semibold text-(--black) outline-none transition-colors focus:border-(--navy) disabled:cursor-not-allowed disabled:opacity-50 ${
                              isDirty ? "border-(--navy)" : "border-(--border)"
                            }`}
                          />
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center">
                            <button
                              type="button"
                              onClick={() => void updateStock(variant.id)}
                              disabled={isUpdating || !variant.active || !isDirty}
                              className="flex h-10 min-w-28 cursor-pointer items-center justify-center gap-2 rounded-md bg-(--navy) px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-(--white) transition-colors duration-200 hover:bg-[#061a33] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              {isUpdating ? (
                                <>
                                  <i
                                    className="ri-loader-4-line animate-spin text-[16px]"
                                    aria-hidden="true"
                                  />
                                  Saving
                                </>
                              ) : (
                                <>
                                  <i
                                    className="ri-save-line text-[16px]"
                                    aria-hidden="true"
                                  />
                                  Save
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="border-t border-(--border) px-5 py-4 text-[13px] text-(--grey)">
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
  tone: "navy" | "amber" | "red";
};

const toneClasses: Record<StatCardProps["tone"], { icon: string; value: string }> = {
  navy: { icon: "text-(--navy)", value: "text-(--navy)" },
  amber: { icon: "text-amber-700", value: "text-amber-700" },
  red: { icon: "text-red-700", value: "text-red-700" },
};

const StatCard = ({ label, value, icon, tone }: StatCardProps) => (
  <div className="rounded-xl border border-(--border) bg-(--white) p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6">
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
      className={`mt-4 font-display text-[28px] font-black leading-none tracking-[-0.03em] sm:text-[32px] ${toneClasses[tone].value}`}
    >
      {value}
    </h2>
  </div>
);

export default AdminInventory;