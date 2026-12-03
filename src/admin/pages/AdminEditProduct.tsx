
import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { adminRequest } from "../services/api";

interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  pricePesewas: number;
  category: string;
  imagePath: string | null;
  gallery: string[];
  active: boolean;
}

interface Variant {
  id: string;
  productId: string;
  color: string;
  size: string;
  sku: string;
  stockQuantity: number;
  active: boolean;
}

export default function AdminEditProduct() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);

  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");
  const [newStock, setNewStock] = useState("0");

  const [variantValues, setVariantValues] = useState<
    Record<string, { color: string; size: string }>
  >({});
  const [stockValues, setStockValues] = useState<Record<string, string>>({});
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadProduct = useCallback(async () => {
    if (!id) return;

    setLoading(true);
    setError("");

    try {
      const data = await adminRequest<{
        product: Product;
        variants: Variant[];
      }>(`/products/${id}`);

      setProduct(data.product);
      setVariants(data.variants);

      setName(data.product.name);
      setDescription(data.product.description || "");
      setCategory(data.product.category);
      setPrice((data.product.pricePesewas / 100).toFixed(2));
      setActive(data.product.active);
      setImagePreview(data.product.imagePath || "");

      setVariantValues(
        Object.fromEntries(
          data.variants.map((variant) => [
            variant.id,
            { color: variant.color, size: variant.size },
          ])
        )
      );
      setStockValues(
        Object.fromEntries(
          data.variants.map((variant) => [
            variant.id,
            String(variant.stockQuantity),
          ])
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load product."
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadProduct();
  }, [loadProduct]);

  const handleImageChange = (file?: File) => {
    if (!file) return;

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Choose a JPG, PNG, WebP or AVIF image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("The image must be 5 MB or smaller.");
      return;
    }

    setError("");
    setImage(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!id || !name.trim() || !category.trim() || !price) {
      setError("Complete the product name, category and price.");
      return;
    }

    const priceNumber = Number(price);

    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      setError("Enter a valid product price.");
      return;
    }

    setSaving(true);

    try {
      let imagePath = product?.imagePath ?? null;

      if (image) {
        const formData = new FormData();
        formData.append("image", image);

        const uploadResponse = await adminRequest<{
          image: { url: string };
        }>("/uploads", {
          method: "POST",
          body: formData,
        });

        imagePath = uploadResponse.image.url;
      }

      await adminRequest(`/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          category: category.trim(),
          pricePesewas: Math.round(priceNumber * 100),
          imagePath,
          active,
        }),
      });

      setImage(null);
      setSuccess("Product details updated successfully.");
      await loadProduct();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update product."
      );
    } finally {
      setSaving(false);
    }
  };

  const updateStock = async (variant: Variant) => {
    setError("");
    setSuccess("");

    const quantity = Number(stockValues[variant.id]);

    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > 100000
    ) {
      setError("Enter a valid stock quantity.");
      return;
    }

    try {
      await adminRequest(`/inventory/${variant.id}`, {
        method: "PATCH",
        body: JSON.stringify({ stockQuantity: quantity }),
      });

      setSuccess(`Stock updated for ${variant.color} — ${variant.size}.`);
      await loadProduct();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update stock."
      );
    }
  };

  const updateVariant = async (variant: Variant) => {
    setError("");
    setSuccess("");

    const values = variantValues[variant.id] ?? {
      color: variant.color,
      size: variant.size,
    };
    const color = values.color.trim();
    const size = values.size.trim();

    if (!color || !size) {
      setError("Enter both a colour and a size.");
      return;
    }

    const duplicate = variants.find((other) => {
      if (other.id === variant.id) return false;
      const otherValues = variantValues[other.id] ?? other;
      return (
        otherValues.color.trim().toLowerCase() === color.toLowerCase() &&
        otherValues.size.trim().toLowerCase() === size.toLowerCase()
      );
    });

    if (duplicate) {
      setError("Another variant already uses this colour and size.");
      return;
    }

    setSavingVariantId(variant.id);

    try {
      await adminRequest(`/products/${id}/variants/${variant.id}`, {
        method: "PATCH",
        body: JSON.stringify({ color, size }),
      });

      setSuccess(
        "Variant options updated. Its SKU and stock were preserved."
      );
      await loadProduct();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update variant."
      );
    } finally {
      setSavingVariantId(null);
    }
  };

  const toggleVariant = async (variant: Variant) => {
    setError("");
    setSuccess("");

    try {
      await adminRequest(
        `/products/${id}/variants/${variant.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ active: !variant.active }),
        }
      );

      setSuccess(
        `${variant.color} — ${variant.size} ${
          variant.active ? "deactivated" : "activated"
        }.`
      );

      await loadProduct();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update variant."
      );
    }
  };

  const addVariant = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!id || !newColor.trim() || !newSize.trim()) {
      setError("Enter both a colour and a size.");
      return;
    }

    const existing = variants.find(
      (variant) =>
        variant.color.toLowerCase() === newColor.trim().toLowerCase() &&
        variant.size.toLowerCase() === newSize.trim().toLowerCase()
    );

    try {
      if (existing) {
        if (existing.active) {
          setError("This colour and size combination already exists.");
          return;
        }

        await adminRequest(
          `/products/${id}/variants/${existing.id}/status`,
          {
            method: "PATCH",
            body: JSON.stringify({ active: true }),
          }
        );

        setSuccess("Existing variant reactivated. Its original SKU was preserved.");
      } else {
        await adminRequest(`/products/${id}/variants`, {
          method: "POST",
          body: JSON.stringify({
            color: newColor.trim(),
            size: newSize.trim(),
            stockQuantity: Number(newStock),
          }),
        });

        setSuccess("New variant added successfully.");
      }

      setNewColor("");
      setNewSize("");
      setNewStock("0");

      await loadProduct();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add variant."
      );
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-sm text-gray-500">
        <i className="ri-loader-4-line mr-2 animate-spin" />
        Loading product...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error || "Product could not be found."}
        <button
          onClick={() => navigate("/admin/products")}
          className="ml-3 font-semibold underline"
        >
          Back to products
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <div>
        <button
          type="button"
          onClick={() => navigate("/admin/products")}
          className="mb-4 flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#0b294d]"
        >
          <i className="ri-arrow-left-line" />
          Back to Products
        </button>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#b9a98a]">
          Store catalogue
        </p>

        <h1 className="mt-2 text-2xl font-bold text-[#0b294d]">
          Edit Product
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Update product information, images, colours, sizes and inventory.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="mb-5 font-bold text-[#0b294d]">
            Product Information
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Product Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Category *
              </label>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Selling Price (GH₵) *
              </label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Product Status
              </label>
              <select
                value={active ? "active" : "inactive"}
                onChange={(e) => setActive(e.target.value === "active")}
                className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Product Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full resize-y rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="font-bold text-[#0b294d]">Product Image</h2>
          <p className="mt-1 text-sm text-gray-400">
            Choose a replacement image. Leave unchanged to keep the current image.
          </p>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-48 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-gray-300 bg-[#faf9f6]">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-xs text-gray-400">No image</span>
              )}
            </div>

            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0b294d] px-5 py-3 text-sm font-semibold text-white hover:bg-[#153b68]">
                <i className="ri-upload-2-line" />
                Choose Replacement Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => handleImageChange(e.target.files?.[0])}
                />
              </label>

              {image && (
                <p className="mt-2 text-xs text-gray-500">{image.name}</p>
              )}
            </div>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate("/admin/products")}
            disabled={saving}
            className="rounded-lg border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-600"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-[#0b294d] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Product Changes"}
          </button>
        </div>
      </form>

      <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="font-bold text-[#0b294d]">
            Colours, Sizes & Inventory
          </h2>
          <p className="mt-1 text-sm text-gray-400">
            Manage each variant separately. Existing SKUs are preserved.
          </p>
        </div>

        <div className="space-y-3">
          {variants.map((variant) => (
            <div
              key={variant.id}
              className="rounded-lg border border-gray-200 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0b294d]">
                    {variant.color} — {variant.size}
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    SKU: {variant.sku}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {variant.active ? "Active" : "Inactive"}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleVariant(variant)}
                  className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                    variant.active
                      ? "bg-red-50 text-red-600"
                      : "bg-green-50 text-green-700"
                  }`}
                >
                  {variant.active ? "Deactivate" : "Reactivate"}
                </button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    Colour
                  </label>
                  <input
                    value={
                      variantValues[variant.id]?.color ?? variant.color
                    }
                    onChange={(e) =>
                      setVariantValues((current) => ({
                        ...current,
                        [variant.id]: {
                          color: e.target.value,
                          size:
                            current[variant.id]?.size ?? variant.size,
                        },
                      }))
                    }
                    maxLength={80}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#0b294d]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs text-gray-500">
                    Size
                  </label>
                  <input
                    value={variantValues[variant.id]?.size ?? variant.size}
                    onChange={(e) =>
                      setVariantValues((current) => ({
                        ...current,
                        [variant.id]: {
                          color:
                            current[variant.id]?.color ?? variant.color,
                          size: e.target.value,
                        },
                      }))
                    }
                    maxLength={40}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#0b294d]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void updateVariant(variant)}
                  disabled={savingVariantId === variant.id}
                  className="rounded-lg border border-[#0b294d] px-4 py-2 text-xs font-semibold text-[#0b294d] hover:bg-[#f4f0e8] disabled:opacity-60"
                >
                  {savingVariantId === variant.id
                    ? "Saving..."
                    : "Save Options"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div className="w-32">
                  <label className="mb-1 block text-xs text-gray-500">
                    Available Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100000"
                    step="1"
                    value={stockValues[variant.id] ?? variant.stockQuantity}
                    onChange={(e) =>
                      setStockValues((current) => ({
                        ...current,
                        [variant.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#0b294d]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void updateStock(variant)}
                  className="rounded-lg border border-[#0b294d] px-4 py-2 text-xs font-semibold text-[#0b294d] hover:bg-[#f4f0e8]"
                >
                  Update Stock
                </button>
              </div>
            </div>
          ))}

          {variants.length === 0 && (
            <p className="py-5 text-center text-sm text-gray-400">
              No variants have been added yet.
            </p>
          )}
        </div>

        <div className="mt-7 border-t border-gray-100 pt-6">
          <h3 className="mb-4 font-bold text-[#0b294d]">
            Add Colour / Size
          </h3>

          <form onSubmit={addVariant} className="grid gap-3 sm:grid-cols-4">
            <input
              required
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              placeholder="Colour e.g. Black"
              className="rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#0b294d]"
            />

            <input
              required
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              placeholder="Size e.g. XL"
              className="rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#0b294d]"
            />

            <input
              required
              type="number"
              min="0"
              max="100000"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              placeholder="Stock quantity"
              className="rounded-lg border border-gray-200 px-3 py-3 text-sm outline-none focus:border-[#0b294d]"
            />

            <button
              type="submit"
              className="rounded-lg bg-[#0b294d] px-4 py-3 text-sm font-semibold text-white hover:bg-[#153b68]"
            >
              Add Variant
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
