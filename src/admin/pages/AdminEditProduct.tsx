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
      <div className="-m-5 min-h-[calc(100vh-76px)] bg-white p-5 sm:-m-8 sm:p-8">
        <div className="rounded-xl border border-(--border) bg-white p-12 text-center">
          <i
            className="ri-loader-4-line block animate-spin text-[32px] text-(--navy)"
            aria-hidden="true"
          />
          <p className="mt-3 text-[15px] text-(--grey)">Loading product...</p>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
        <div role="alert" className="rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] text-red-700">
          {error || "Product could not be found."}
        </div>
        <button
          type="button"
          onClick={() => navigate("/admin/products")}
          className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          Back to Products
        </button>
      </div>
    );
  }

  return (
    <div className="-m-5 min-h-[calc(100vh-76px)] space-y-7 bg-white p-5 sm:-m-8 sm:p-8">
      <div>
        <button
          type="button"
          onClick={() => navigate("/admin/products")}
          className="mb-5 flex cursor-pointer items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-(--grey) transition-colors hover:text-(--navy)"
        >
          <i className="ri-arrow-left-line text-[16px]" aria-hidden="true" />
          Back to Products
        </button>

        <span className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-(--black)">
          <span className="h-px w-8 bg-(--navy)" aria-hidden="true" />
          Store catalogue
        </span>

        <h1 className="mt-3 text-[28px] font-semibold uppercase leading-none tracking-[0.01em] text-(--black) sm:text-[34px]">
          Edit Product
        </h1>

        <p className="mt-3 text-[15px] text-(--grey)">
          Update product information, images, colours, sizes and inventory.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div role="status" className="rounded-md border border-emerald-700/30 bg-emerald-50 p-4 text-[14px] text-emerald-800">
          {success}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Product Information
              </h2>
            </div>
          </div>

          <div className="p-5">

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                Product Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              />
            </div>

            <div>
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                Category *
              </label>
              <input
                required
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              />
            </div>

            <div>
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                Selling Price (GH₵) *
              </label>
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full px-4 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              />
            </div>

            <div>
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                Product Status
              </label>
              <select
                value={active ? "active" : "inactive"}
                onChange={(e) => setActive(e.target.value === "active")}
                className="w-full cursor-pointer px-4 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                Product Description
              </label>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full resize-y px-4 py-3 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              />
            </div>
          </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Product Image
              </h2>
              <p className="mt-1 text-[13px] text-(--grey)">
                Choose a replacement image. Leave unchanged to keep the current image.
              </p>
            </div>
          </div>

          <div className="p-5">

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-48 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-(--border) bg-white">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[13px] text-(--grey)">No image</span>
              )}
            </div>

            <div>
              <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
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
                <p className="mt-2 text-[13px] text-(--grey)">{image.name}</p>
              )}
            </div>
          </div>
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate("/admin/products")}
            disabled={saving}
            className="flex h-11 cursor-pointer items-center justify-center rounded-md border border-(--border) bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--grey) transition-colors hover:border-(--navy) hover:text-(--navy) disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Saving..." : "Save Product Changes"}
          </button>
        </div>
      </form>

      <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Colours, Sizes &amp; Inventory
              </h2>
              <p className="mt-1 text-[13px] text-(--grey)">
                Manage each variant separately. Existing SKUs are preserved.
              </p>
            </div>
          </div>

          <div className="p-5">

        <div className="space-y-3">
          {variants.map((variant) => (
            <div
              key={variant.id}
              className="rounded-md border border-(--border) bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[15px] font-semibold text-(--black)">
                    {variant.color} — {variant.size}
                  </p>
                  <p className="mt-1 font-mono text-[12px] text-(--grey)">
                    SKU: {variant.sku}
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-md border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                      variant.active
                        ? "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                        : "border-(--border) bg-white text-(--grey)"
                    }`}
                  >
                    {variant.active ? "Active" : "Inactive"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => void toggleVariant(variant)}
                  className={`cursor-pointer rounded-md border px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.06em] ${
                    variant.active
                      ? "border-red-700/30 bg-red-50 text-red-700"
                      : "border-emerald-700/30 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {variant.active ? "Deactivate" : "Reactivate"}
                </button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                    className="w-full px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                    className="w-full px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void updateVariant(variant)}
                  disabled={savingVariantId === variant.id}
                  className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingVariantId === variant.id
                    ? "Saving..."
                    : "Save Options"}
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div className="w-36">
                  <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                    className="w-full px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void updateStock(variant)}
                  className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Update Stock
                </button>
              </div>
            </div>
          ))}

          {variants.length === 0 && (
            <p className="py-5 text-center text-[14px] text-(--grey)">
              No variants have been added yet.
            </p>
          )}
        </div>

        <div className="-mx-5 mt-7 border-t border-(--border) px-5 pt-5">
          <h3 className="mb-4 text-[15px] font-semibold uppercase text-(--black)">
            Add Colour / Size
          </h3>

          <form onSubmit={addVariant} className="grid gap-3 sm:grid-cols-4">
            <input
              required
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              placeholder="Colour e.g. Black"
              aria-label="Colour e.g. Black"
              className="min-w-0 px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
            />

            <input
              required
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              placeholder="Size e.g. XL"
              aria-label="Size e.g. XL"
              className="min-w-0 px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
            />

            <input
              required
              type="number"
              min="0"
              max="100000"
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
              placeholder="Stock quantity"
              aria-label="Stock quantity"
              className="min-w-0 px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
            />

            <button
              type="submit"
              className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Add Variant
            </button>
          </form>
        </div>
        </div>
      </section>
    </div>
  );
}