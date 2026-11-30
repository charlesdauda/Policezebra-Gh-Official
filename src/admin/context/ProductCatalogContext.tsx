import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import type {
  Product,
  ProductColor,
} from "../../data/products";

import { resolveProductImage } from "../../data/products";
import { ProductCatalogContext } from "./ProductCatalogTypes";

const API_BASE = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

interface ApiVariant {
  id: string;
  color: string;
  size: string;
  sku: string;
  stockQuantity: number;
  available: boolean;
}

interface ApiProduct {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  pricePesewas: number;
  imagePath: string | null;
  gallery: string[];
  variants: ApiVariant[];
}

const EUR_RATE = 0.07;

const knownColors: Record<string, string> = {
  black: "#080808",
  white: "#ffffff",
  blue: "#2563eb",
  navy: "#0b294d",
  red: "#dc2626",
  green: "#16a34a",
  yellow: "#eab308",
  grey: "#808080",
  gray: "#808080",
  brown: "#854d0e",
  beige: "#d6c2a1",
  cream: "#f7f5f0",
  pink: "#ec4899",
  purple: "#9333ea",
  violet: "#7c3aed",
  orange: "#ea580c",
};

const getColor = (name: string): ProductColor => ({
  name,
  hex: knownColors[name.toLowerCase()] || "#a1a1aa",
});

const mapProduct = (item: ApiProduct): Product => {
  const priceGhs = item.pricePesewas / 100;

  const uniqueColors = [
    ...new Map(
      item.variants.map((variant) => [
        variant.color.toLowerCase(),
        getColor(variant.color),
      ])
    ).values(),
  ];

  const uniqueSizes = [
    ...new Set(item.variants.map((variant) => variant.size)),
  ];

  return {
    id: item.id,
    brand: "Police Zebra",
    category: item.category,
    name: item.name,
    description: item.description || "",
    ghs: priceGhs,
    eur: Math.round(priceGhs * EUR_RATE),
    image: resolveProductImage(item.imagePath),
    gallery: (item.gallery || [])
      .map((image) => resolveProductImage(image))
      .filter(Boolean),
    colors: uniqueColors,
    sizes: uniqueSizes,
    variants: item.variants.map((variant) => ({
      id: variant.id,
      color: variant.color,
      size: variant.size,
      sku: variant.sku,
      stockQuantity: variant.stockQuantity,
      available: variant.available,
    })),
  };
};

export const ProductCatalogProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refreshProducts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_BASE}/api/products`, {
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(
          `Catalogue request failed (${response.status}).`
        );
      }

      const data = (await response.json()) as {
        products: ApiProduct[];
      };

      setProducts(data.products.map(mapProduct));
    } catch (err) {
      setProducts([]);

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  return (
    <ProductCatalogContext.Provider
      value={{
        products,
        loading,
        error,
        refreshProducts,
      }}
    >
      {children}
    </ProductCatalogContext.Provider>
  );
};
