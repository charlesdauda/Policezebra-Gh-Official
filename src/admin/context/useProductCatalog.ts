import { useContext } from "react";
import { ProductCatalogContext } from "./ProductCatalogTypes";

export const useProductCatalog = () => {
  const context = useContext(ProductCatalogContext);

  if (!context) {
    throw new Error(
      "useProductCatalog must be used inside ProductCatalogProvider."
    );
  }

  return context;
};