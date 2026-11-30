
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

  return (
    <div className="space-y-7">
      {/* Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b9a98a]">
            Store catalogue
          </p>

          <h1 className="mt-2 text-2xl font-bold text-[#0b294d]">
            Products
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage your store products, prices and inventory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={loadProducts}
            disabled={loading || deletingProductId !== null}
            className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#0b294d] hover:bg-gray-50 disabled:opacity-50"
          >
            <i className="ri-refresh-line" />
            Refresh
          </button>

          <button
            onClick={() => navigate("/admin/products/new")}
            className="flex items-center gap-2 rounded-lg bg-[#0b294d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#153b68]"
          >
            <i className="ri-add-line" />
            Add Product
          </button>
        </div>
      </div>

      {/* Success */}
      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <i className="ri-checkbox-circle-line mr-2" />
          {success}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <p className="text-sm text-gray-500">Total Products</p>
          <h2 className="mt-2 text-2xl font-bold text-[#0b294d]">
            {products.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <p className="text-sm text-gray-500">Active Products</p>
          <h2 className="mt-2 text-2xl font-bold text-green-700">
            {activeProducts.length}
          </h2>
        </div>

        <div className="rounded-xl border border-gray-100 bg-white p-5">
          <p className="text-sm text-gray-500">Total Stock Units</p>
          <h2 className="mt-2 text-2xl font-bold text-[#0b294d]">
            {inventory.reduce(
              (total, item) => total + item.variant.stockQuantity,
              0
            )}
          </h2>
        </div>
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-gray-100 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search products..."
            className="w-full rounded-lg border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#0b294d]"
          />
        </div>

        <select
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
        >
          {categories.map((item) => (
            <option key={item} value={item}>
              {item === "All" ? "All Categories" : item}
            </option>
          ))}
        </select>
      </div>

      {/* Product table */}
      <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-5">
          <div>
            <h3 className="font-bold text-[#0b294d]">All Products</h3>
            <p className="mt-1 text-xs text-gray-400">
              {filteredProducts.length} product(s) found
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading products...
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-12 text-center">
            <i className="ri-shopping-bag-3-line text-4xl text-gray-300" />
            <p className="mt-3 font-semibold text-[#0b294d]">
              No products found
            </p>
            <p className="mt-1 text-sm text-gray-400">
              Products will appear here once they are available.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-225 text-left text-sm">
              <thead className="bg-[#faf9f6] text-xs uppercase tracking-wide text-gray-400">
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

              <tbody className="divide-y divide-gray-100">
                {filteredProducts.map((product) => {
                  const variants = getProductInventory(product.id);
                  const totalStock = getTotalStock(product.id);
                  const isDeleting = deletingProductId === product.id;

                  return (
                    <tr
                      key={product.id}
                      className="transition hover:bg-gray-50"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f5f3ee]">
                            {product.imagePath ? (
                              <img
                                src={product.imagePath}
                                alt={product.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <i className="ri-image-line text-xl text-gray-400" />
                            )}
                          </div>

                          <div>
                            <p className="font-semibold text-[#0b294d]">
                              {product.name}
                            </p>
                            <p className="mt-1 text-xs text-gray-400">
                              {product.slug}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {product.category}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 font-semibold text-[#0b294d]">
                        {formatPrice(product.pricePesewas)}
                      </td>

                      <td className="px-5 py-4 text-gray-600">
                        {variants.length}
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={
                            totalStock === 0
                              ? "font-semibold text-red-600"
                              : totalStock <= 5
                                ? "font-semibold text-amber-600"
                                : "font-semibold text-green-700"
                          }
                        >
                          {totalStock} units
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            product.active
                              ? "bg-green-50 text-green-700"
                              : "bg-gray-100 text-gray-500"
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
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-100 bg-blue-50 text-[#0b294d] transition hover:bg-blue-100 disabled:opacity-50"
                          >
                            <i className="ri-edit-line text-lg" />
                          </button>

                          <button
                            type="button"
                            title="Delete product"
                            aria-label={`Delete ${product.name}`}
                            onClick={() => handleDeleteProduct(product)}
                            disabled={deletingProductId !== null}
                            className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-100 bg-red-50 text-red-600 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <i className="ri-delete-bin-line text-lg" />
                          </button>
                        </div>

                        {isDeleting && (
                          <p className="mt-1 text-center text-[10px] text-gray-400">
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

