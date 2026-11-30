import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { adminRequest } from "../services/api";

interface SizeStock {
  size: string;
  stockQuantity: string;
}

interface ColorGroup {
  id: string;
  color: string;
  sizes: SizeStock[];
}

const SIZE_OPTIONS = [
  "XS", "S", "M", "L", "XL", "XXL", "XXXL",
  "36", "37", "38", "39", "40", "41",
  "42", "43", "44", "45", "46",
  "One Size",
];

const createColorGroup = (): ColorGroup => ({
  id: crypto.randomUUID(),
  color: "",
  sizes: [],
});

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

export default function AdminAddProduct() {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [active, setActive] = useState(true);

  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  const [colorGroups, setColorGroups] = useState<ColorGroup[]>([
    createColorGroup(),
  ]);

  const [customSizes, setCustomSizes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const addColor = () => {
    setColorGroups((current) => [...current, createColorGroup()]);
  };

  const removeColor = (id: string) => {
    setColorGroups((current) =>
      current.length === 1
        ? current
        : current.filter((group) => group.id !== id)
    );
  };

  const updateColor = (id: string, color: string) => {
    setColorGroups((current) =>
      current.map((group) =>
        group.id === id ? { ...group, color } : group
      )
    );
  };

  const toggleSize = (colorId: string, size: string) => {
    setColorGroups((current) =>
      current.map((group) => {
        if (group.id !== colorId) return group;

        const exists = group.sizes.some(
          (item) => item.size.toLowerCase() === size.toLowerCase()
        );

        return {
          ...group,
          sizes: exists
            ? group.sizes.filter(
                (item) => item.size.toLowerCase() !== size.toLowerCase()
              )
            : [...group.sizes, { size, stockQuantity: "0" }],
        };
      })
    );
  };

  const updateStock = (
    colorId: string,
    size: string,
    stockQuantity: string
  ) => {
    setColorGroups((current) =>
      current.map((group) =>
        group.id === colorId
          ? {
              ...group,
              sizes: group.sizes.map((item) =>
                item.size === size
                  ? { ...item, stockQuantity }
                  : item
              ),
            }
          : group
      )
    );
  };

  const addCustomSize = (colorId: string) => {
    const size = (customSizes[colorId] || "").trim();

    if (!size) return;

    const group = colorGroups.find((item) => item.id === colorId);

    if (
      group?.sizes.some(
        (item) => item.size.toLowerCase() === size.toLowerCase()
      )
    ) {
      setError(`The size "${size}" has already been added to this colour.`);
      return;
    }

    toggleSize(colorId, size);

    setCustomSizes((current) => ({
      ...current,
      [colorId]: "",
    }));

    setError("");
  };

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

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!name.trim() || !category.trim() || !price) {
      setError("Please complete the product name, category and price.");
      return;
    }

    const priceNumber = Number(price);

    if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
      setError("Enter a valid product price.");
      return;
    }

    const preparedColors = colorGroups.map((group) => ({
      color: group.color.trim(),
      sizes: group.sizes.map((item) => ({
        size: item.size.trim(),
        stockQuantity: Number(item.stockQuantity),
      })),
    }));

    if (preparedColors.some((group) => !group.color)) {
      setError("Please enter a name for every colour.");
      return;
    }

    if (preparedColors.some((group) => group.sizes.length === 0)) {
      setError("Select at least one size for every colour.");
      return;
    }

    const colorNames = preparedColors.map((group) =>
      group.color.toLowerCase()
    );

    if (new Set(colorNames).size !== colorNames.length) {
      setError("Each colour should only be added once.");
      return;
    }

    const allVariants = preparedColors.flatMap((group) =>
      group.sizes.map((item) => ({
        color: group.color,
        size: item.size,
        stockQuantity: item.stockQuantity,
      }))
    );

    if (
      allVariants.some(
        (variant) =>
          !variant.size ||
          !Number.isInteger(variant.stockQuantity) ||
          variant.stockQuantity < 0 ||
          variant.stockQuantity > 100000
      )
    ) {
      setError("Please enter a valid stock quantity for every size.");
      return;
    }

    setSaving(true);

    try {
      let imagePath: string | null = null;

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

      const productId = crypto.randomUUID();
      const slug = slugify(name);

      if (!slug) {
        throw new Error("Please enter a valid product name.");
      }

      await adminRequest("/products", {
        method: "POST",
        body: JSON.stringify({
          id: productId,
          name: name.trim(),
          slug,
          description: description.trim(),
          pricePesewas: Math.round(priceNumber * 100),
          category: category.trim(),
          imagePath,
          active,
        }),
      });

      // The backend generates a unique SKU for every combination.
      for (const variant of allVariants) {
        await adminRequest(`/products/${productId}/variants`, {
          method: "POST",
          body: JSON.stringify(variant),
        });
      }

      navigate("/admin/products", {
        state: { success: "Product created successfully." },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create this product."
      );
    } finally {
      setSaving(false);
    }
  };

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
          Add New Product
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Add product details, colours, sizes and stock quantities.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Product information */}
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="font-bold text-[#0b294d]">
              Product Information
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Enter the basic details of your product.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Product Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Classic Oversized Hoodie"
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
                placeholder="e.g. Hoodies, T-Shirts, Shoes"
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
                placeholder="250.00"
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
                placeholder="Describe the product..."
                className="w-full resize-y rounded-lg border border-gray-200 px-4 py-3 text-sm outline-none focus:border-[#0b294d]"
              />
            </div>
          </div>
        </section>

        {/* Product image */}
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <h2 className="font-bold text-[#0b294d]">Product Image</h2>
          <p className="mt-1 text-sm text-gray-400">
            JPG, PNG, WebP or AVIF. Maximum size: 5 MB.
          </p>

          <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-48 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-gray-300 bg-[#faf9f6]">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Product preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-gray-400">
                  <i className="ri-image-add-line text-4xl" />
                  <p className="mt-2 text-xs">Image preview</p>
                </div>
              )}
            </div>

            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#0b294d] px-5 py-3 text-sm font-semibold text-white hover:bg-[#153b68]">
                <i className="ri-upload-2-line" />
                Choose Image
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => handleImageChange(e.target.files?.[0])}
                />
              </label>

              {image && (
                <div className="mt-3">
                  <p className="text-sm font-medium text-gray-700">
                    {image.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setImage(null);
                      setImagePreview("");
                    }}
                    className="mt-1 text-xs font-semibold text-red-600"
                  >
                    Remove image
                  </button>
                </div>
              )}

              <p className="mt-3 text-xs text-gray-400">
                Your image will be stored securely in Cloudinary.
              </p>
            </div>
          </div>
        </section>

        {/* Colours and sizes */}
        <section className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-bold text-[#0b294d]">
                Colours, Sizes & Inventory
              </h2>
              <p className="mt-1 text-sm text-gray-400">
                Add each colour once, then select all its available sizes.
              </p>
            </div>

            <button
              type="button"
              onClick={addColor}
              className="flex items-center gap-2 rounded-lg border border-[#0b294d] px-4 py-2.5 text-sm font-semibold text-[#0b294d] hover:bg-[#f4f0e8]"
            >
              <i className="ri-add-line" />
              Add Colour
            </button>
          </div>

          <div className="mt-6 space-y-5">
            {colorGroups.map((group, index) => (
              <div
                key={group.id}
                className="rounded-xl border border-gray-200 bg-[#faf9f6] p-4 sm:p-5"
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <p className="font-bold text-[#0b294d]">
                    Colour {index + 1}
                  </p>

                  <button
                    type="button"
                    disabled={colorGroups.length === 1}
                    onClick={() => removeColor(group.id)}
                    className="text-sm font-medium text-red-500 hover:text-red-700 disabled:opacity-30"
                  >
                    <i className="ri-delete-bin-line mr-1" />
                    Remove Colour
                  </button>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Colour Name *
                  </label>
                  <input
                    required
                    value={group.color}
                    onChange={(e) =>
                      updateColor(group.id, e.target.value)
                    }
                    placeholder="e.g. Black"
                    className="w-full rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0b294d] sm:max-w-md"
                  />
                </div>

                <div className="mt-6">
                  <label className="mb-3 block text-sm font-medium text-gray-700">
                    Select Available Sizes *
                  </label>

                  <div className="flex flex-wrap gap-2">
                    {SIZE_OPTIONS.map((size) => {
                      const selected = group.sizes.some(
                        (item) => item.size === size
                      );

                      return (
                        <button
                          key={size}
                          type="button"
                          onClick={() => toggleSize(group.id, size)}
                          className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${
                            selected
                              ? "border-[#0b294d] bg-[#0b294d] text-white"
                              : "border-gray-200 bg-white text-gray-600 hover:border-[#0b294d]"
                          }`}
                        >
                          {selected && (
                            <i className="ri-check-line mr-1" />
                          )}
                          {size}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5">
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                      Add a Custom Size
                    </label>

                    <div className="flex max-w-md gap-2">
                      <input
                        value={customSizes[group.id] || ""}
                        onChange={(e) =>
                          setCustomSizes((current) => ({
                            ...current,
                            [group.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addCustomSize(group.id);
                          }
                        }}
                        placeholder="e.g. 47, 3XL, Free Size"
                        className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#0b294d]"
                      />

                      <button
                        type="button"
                        onClick={() => addCustomSize(group.id)}
                        className="rounded-lg bg-[#0b294d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#153b68]"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {group.sizes.length > 0 && (
                  <div className="mt-6 border-t border-gray-200 pt-5">
                    <h3 className="mb-3 text-sm font-bold text-[#0b294d]">
                      Stock Quantities — {group.color || "This Colour"}
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {group.sizes.map((item) => (
                        <div
                          key={item.size}
                          className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-gray-400">Size</p>
                            <p className="font-bold text-[#0b294d]">
                              {item.size}
                            </p>
                          </div>

                          <div className="w-24">
                            <label className="mb-1 block text-xs text-gray-500">
                              Quantity
                            </label>
                            <input
                              required
                              type="number"
                              min="0"
                              max="100000"
                              step="1"
                              value={item.stockQuantity}
                              onChange={(e) =>
                                updateStock(
                                  group.id,
                                  item.size,
                                  e.target.value
                                )
                              }
                              className="w-full rounded-lg border border-gray-200 px-2 py-2 text-sm outline-none focus:border-[#0b294d]"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              toggleSize(group.id, item.size)
                            }
                            title={`Remove size ${item.size}`}
                            className="mt-4 text-gray-400 hover:text-red-600"
                          >
                            <i className="ri-close-circle-line text-lg" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {group.sizes.length === 0 && (
                  <p className="mt-4 text-xs text-gray-400">
                    No sizes selected yet.
                  </p>
                )}
              </div>
            ))}
          </div>

          <p className="mt-5 text-xs leading-5 text-gray-400">
            Each selected colour and size combination will receive its own
            automatically generated SKU and stock record.
          </p>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-3 pb-6">
          <button
            type="button"
            onClick={() => navigate("/admin/products")}
            disabled={saving}
            className="rounded-lg border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-lg bg-[#0b294d] px-6 py-3 text-sm font-semibold text-white hover:bg-[#153b68] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <i className="ri-loader-4-line animate-spin" />
                Saving Product...
              </>
            ) : (
              <>
                <i className="ri-save-line" />
                Save Product
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}