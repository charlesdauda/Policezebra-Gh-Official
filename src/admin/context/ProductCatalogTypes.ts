import { createContext } from "react";
import type { Product } from "../../data/products";

export interface ProductCatalogContextType {
  products: Product[];
  loading: boolean;
  error: string;
  refreshProducts: () => Promise<void>;
}

export const ProductCatalogContext =
  createContext<ProductCatalogContextType | undefined>(undefined);