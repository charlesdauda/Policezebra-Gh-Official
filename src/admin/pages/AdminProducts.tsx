import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { adminRequest } from "../services/api";

interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  pricePesewas: number;
  category: string;
  imagePath: string | null;
  active: boolean;
}

interface ProductVariant {
  id: string;
  productId: string;
  color: string;
  size: string;
  sku: string;
  stockQuantity: number;
  active: boolean;
}

interface InventoryItem {
  variant: ProductVariant;
  productName: string;
}

const formatPrice = (pesewas: number) =>
  new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: "GHS",
  }).format(pesewas / 100);

export default function AdminProducts() {
  const navigate = useNavigate();

  const [products, setProducts] = useState<Product[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError("");

      const [productResponse, inventoryResponse] = await Promise.all([
        adminRequest<{ products: Product[] }>("/products"),
        adminRequest<{ inventory: InventoryItem[] }>("/inventory"),
      ]);

      setProducts(productResponse.products);
      setInventory(inventoryResponse.inventory);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  const activeProducts = products.filter((product) => product.active);

  const categories = useMemo(
    () => [
      "All",
      ...Array.from(new Set(products.map((product) => product.category))),
    ],
    [products]
  );

  const filteredProducts = useMemo(() => {
    return products.filter((product) => {
      const matchesSearch =
        product.name.toLowerCase().includes(search.toLowerCase()) ||
        product.category.toLowerCase().includes(search.toLowerCase()) ||
        product.slug.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        category === "All" || product.category === category;

      return matchesSearch && matchesCategory;
    });
  }, [products, search, category]);

  const getProductInventory = (productId: string) =>
    inventory.filter((item) => item.variant.productId === productId);

  const getTotalStock = (productId: string) =>
    getProductInventory(productId).reduce(
      (total, item) => total + item.variant.stockQuantity,
      0
    );

  const handleDeleteProduct = async (product: Product) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${product.name}"?\n\n` +
      "This action will remove the product from your store. Please make sure you understand how this affects its variants and historical orders."
    );

    if (!confirmed) return;

    try {
      setDeletingProductId(product.id);
      setError("");
      setSuccess("");

      await adminRequest(`/products/${product.id}`, {
        method: "DELETE",
      });

      setSuccess(`"${product.name}" was successfully deleted.`);
      await loadProducts();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete this product."
      );
    } finally {
      setDeletingProductId(null);
    }
  };

  const totalStockUnits = inventory.reduce(
    (total, item) => total + item.variant.stockQuantity,
    0
  );

  const summary = [
    { title: "Total Products", value: products.length },
    { title: "Active Products", value: activeProducts.length },
    { title: "Total Stock Units", value: totalStockUnits },
  ];

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
            <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
            Store catalogue
          </span>

          <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
            Products
          </h1>

          <p className="mt-3 text-[15px] text-(--grey)">
            Manage your store products, prices and inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={loadProducts}
            disabled={loading || deletingProductId !== null}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-md border-[1.5px] border-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors duration-200 hover:bg-(--navy) hover:text-(--white) disabled:cursor-not-allowed disabled:opacity-60"
          >
            <i
              className={`ri-refresh-line text-[16px] ${loading ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            Refresh
          </button>

          <button
            onClick={() => navigate("/admin/products/new")}
            className="flex h-11 cursor-pointer items-center gap-2 rounded-md bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--white) transition-colors duration-200 hover:bg-[#061a33]"
          >
            <i className="ri-add-line text-[18px]" aria-hidden="true" />
            Add Product
          </button>
        </div>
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
        {summary.map((item) => (
          <div
            key={item.title}
            className="rounded-xl border border-(--border) bg-(--white) p-5 transition-colors duration-300 hover:border-(--navy)/35 sm:p-6"
          >
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
              {item.title}
            </p>
            <h2 className="mt-4 font-display text-[28px] font-black leading-none tracking-[-0.03em] text-(--navy) sm:text-[32px]">
              {item.value}
            </h2>
          </div>
        ))}
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-(--border) bg-(--white) p-4 sm:flex-row">
        <div className="relative flex-1">
          <i
            className="ri-search-line pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[18px] text-(--grey)"
            aria-hidden="true"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products..."
            aria-label="Search products"
            className="h-11 w-full rounded-md border border-(--border) bg-(--white) pl-11 pr-4 text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
          />
        </div>

        <div className="relative sm:w-56">
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filter by category"
            className="h-11 w-full cursor-pointer appearance-none rounded-md border border-(--border) bg-(--white) pl-4 pr-10 text-[15px] text-(--black) outline-none transition-colors focus:border-(--navy)"
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item === "All" ? "All Categories" : item}
              </option>
            ))}
          </select>
          <i
            className="ri-arrow-down-s-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[20px] text-(--black)"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Product table */}
      <div className="overflow-hidden rounded-xl border border-(--border) bg-(--white)">
        <div className="flex items-center justify-between border-b border-(--border) px-5 py-5">
          <div>
            <h3 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
              All Products
            </h3>
            <p className="mt-1 text-[13px] text-(--grey)">
              {filteredProducts.length} product(s) found
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center">
            <i
              className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[15px] text-(--grey)">Loading products...</p>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <i
              className="ri-shopping-bag-3-line block text-[40px] text-(--navy)"
              aria-hidden="true"
            />
            <p className="mt-3 text-[16px] font-semibold uppercase tracking-[0.02em] text-(--black)">
              No products found
            </p>
            <p className="mt-1 text-[14px] text-(--grey)">
              Products will appear here once they are available.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-225 text-left text-[14px]">
              <thead className="bg-white text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                <tr>
                  <th className="px-5 py-4">Product</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Price</th>
                  <th className="px-5 py-4">Variants</th>
                  <th className="px-5 py-4">Stock</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-center">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-(--border)">
                {filteredProducts.map((product) => {
                  const variants = getProductInventory(product.id);
                  const totalStock = getTotalStock(product.id);
                  const isDeleting = deletingProductId === product.id;

                  return (
                    <tr key={product.id}>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-(--border) bg-(--ivory)">
                            {product.imagePath ? (
                              <img
                                src={product.imagePath}
                                alt={product.name}
                                className="size-full object-cover"
                              />
                            ) : (
                              <i
                                className="ri-image-line text-[22px] text-(--grey)"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          <div>
                            <p className="text-[15px] font-semibold text-(--black)">
                              {product.name}
                            </p>
                            <p className="mt-1 text-[12px] text-(--grey)">
                              {product.slug}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-(--grey)">
                        {product.category}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-(--navy)">
                        {formatPrice(product.pricePesewas)}
                      </td>

                      <td className="px-5 py-4 text-(--grey)">
                        {variants.length}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={
                            totalStock === 0
                              ? "font-semibold text-red-700"
                              : totalStock <= 5
                                ? "font-semibold text-amber-700"
                                : "font-semibold text-(--navy)"
                          }
                        >
                          {totalStock} units
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-block rounded-md px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                            product.active
                              ? "bg-(--navy) text-(--white)"
                              : "border border-(--border) bg-(--ivory) text-(--grey)"
                          }`}
                        >
                          {product.active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            title="Edit product"
                            aria-label={`Edit ${product.name}`}
                            onClick={() =>
                              navigate(`/admin/products/${product.id}/edit`)
                            }
                            disabled={isDeleting}
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-(--white) text-(--navy) transition-colors hover:border-(--navy) disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <i className="ri-edit-line text-[18px]" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            title="Delete product"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => handleDeleteProduct(product)}
                            disabled={deletingProductId !== null}
                            className="flex size-9 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-(--white) text-red-700 transition-colors hover:border-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <i className="ri-delete-bin-line text-[18px]" aria-hidden="true" />
                          </button>
                        </div>

                        {isDeleting && (
                          <p className="mt-1 text-center text-[11px] text-(--grey)">
                            Deleting...
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}