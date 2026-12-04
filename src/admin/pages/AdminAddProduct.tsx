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
          Add New Product
        </h1>

        <p className="mt-3 text-[15px] text-(--grey)">
          Add product details, colours, sizes and stock quantities.
        </p>
      </div>

      {error && (
        <div role="alert" className="rounded-md border border-red-700/30 bg-red-50 p-4 text-[14px] text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Product information */}
        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Product Information
              </h2>
              <p className="mt-1 text-[13px] text-(--grey)">
                Enter the basic details of your product.
              </p>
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
                placeholder="e.g. Classic Oversized Hoodie"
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
                placeholder="e.g. Hoodies, T-Shirts, Shoes"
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
                placeholder="250.00"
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
                placeholder="Describe the product..."
                className="w-full resize-y px-4 py-3 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
              />
            </div>
          </div>
          </div>
        </section>

        {/* Product image */}
        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Product Image
              </h2>
              <p className="mt-1 text-[13px] text-(--grey)">
                JPG, PNG, WebP or AVIF. Maximum size: 5 MB.
              </p>
            </div>
          </div>

          <div className="p-5">

          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <div className="flex h-48 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-(--border) bg-white">
              {imagePreview ? (
                <img
                  src={imagePreview}
                  alt="Product preview"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center text-(--grey)">
                  <i className="ri-image-add-line text-4xl" />
                  <p className="mt-2 text-xs">Image preview</p>
                </div>
              )}
            </div>

            <div>
              <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60">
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
                  <p className="text-[14px] font-semibold text-(--black)">
                    {image.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setImage(null);
                      setImagePreview("");
                    }}
                    className="mt-1 cursor-pointer text-[11px] font-semibold uppercase tracking-[0.06em] text-red-700 hover:underline"
                  >
                    Remove image
                  </button>
                </div>
              )}

              <p className="mt-3 text-[13px] text-(--grey)">
                Your image will be stored securely in Cloudinary.
              </p>
            </div>
          </div>
          </div>
        </section>

        {/* Colours and sizes */}
        <section className="overflow-hidden rounded-xl border border-(--border) bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-(--border) px-5 py-5">
            <div>
              <h2 className="text-[18px] font-semibold uppercase tracking-[0.01em] text-(--black)">
                Colours, Sizes &amp; Inventory
              </h2>
              <p className="mt-1 text-[13px] text-(--grey)">
                Add each colour once, then select all its available sizes.
              </p>
            </div>
            <button
              type="button"
              onClick={addColor}
              className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--navy) transition-colors hover:bg-(--navy) hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              <i className="ri-add-line text-[16px]" aria-hidden="true" />
              Add Colour
            </button>
          </div>

          <div className="p-5">

          <div className="space-y-5">
            {colorGroups.map((group, index) => (
              <div
                key={group.id}
                className="rounded-md border border-(--border) bg-white p-4 sm:p-5"
              >
                <div className="mb-5 flex items-center justify-between gap-3">
                  <p className="text-[15px] font-semibold uppercase text-(--black)">
                    Colour {index + 1}
                  </p>

                  <button
                    type="button"
                    disabled={colorGroups.length === 1}
                    onClick={() => removeColor(group.id)}
                    className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.06em] text-red-700 hover:underline disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <i className="ri-delete-bin-line mr-1" />
                    Remove Colour
                  </button>
                </div>

                <div>
                  <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
                    Colour Name *
                  </label>
                  <input
                    required
                    value={group.color}
                    onChange={(e) =>
                      updateColor(group.id, e.target.value)
                    }
                    placeholder="e.g. Black"
                    className="w-full px-4 sm:max-w-md h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                  />
                </div>

                <div className="mt-6">
                  <label className="mb-3 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                          className={`cursor-pointer rounded-md border px-4 py-2 text-[13px] font-semibold transition-colors ${
                            selected
                              ? "border-(--navy) bg-(--navy) text-white"
                              : "border-(--border) bg-white text-(--grey) hover:border-(--navy) hover:text-(--navy)"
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
                    <label className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                        className="min-w-0 flex-1 px-3 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                      />

                      <button
                        type="button"
                        onClick={() => addCustomSize(group.id)}
                        className="flex h-11 cursor-pointer items-center justify-center gap-2 rounded-md border-[1.5px] border-(--navy) bg-(--navy) px-5 text-[13px] font-semibold uppercase tracking-[0.06em] text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {group.sizes.length > 0 && (
                  <div className="mt-6 border-t border-(--border) pt-5">
                    <h3 className="mb-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-(--black)">
                      Stock Quantities — {group.color || "This Colour"}
                    </h3>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {group.sizes.map((item) => (
                        <div
                          key={item.size}
                          className="flex items-center gap-3 rounded-md border border-(--border) bg-white p-3"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-[12px] text-(--grey)">Size</p>
                            <p className="text-[15px] font-semibold uppercase text-(--black)">
                              {item.size}
                            </p>
                          </div>

                          <div className="w-24">
                            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-(--grey)">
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
                              className="w-full px-2 h-11 rounded-md border border-(--border) bg-white text-[15px] text-(--black) outline-none transition-colors placeholder:text-(--grey)/60 focus:border-(--navy)"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              toggleSize(group.id, item.size)
                            }
                            title={`Remove size ${item.size}`}
                            className="mt-4 cursor-pointer text-(--grey) hover:text-red-700"
                          >
                            <i className="ri-close-circle-line text-lg" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {group.sizes.length === 0 && (
                  <p className="mt-4 text-[13px] text-(--grey)">
                    No sizes selected yet.
                  </p>
                )}
              </div>
            ))}
          </div>

          <p className="mt-5 text-[13px] leading-5 text-(--grey)">
            Each selected colour and size combination will receive its own
            automatically generated SKU and stock record.
          </p>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-3 pb-6">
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