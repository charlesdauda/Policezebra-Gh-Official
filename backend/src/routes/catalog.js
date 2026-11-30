import { Router } from "express";
import { eq, asc } from "drizzle-orm";
import { db, schema } from "../db/index.js";

const router = Router();

const { products, productVariants, storeSettings } = schema;

// Get public storefront settings.
router.get("/settings", async (_req, res, next) => {
  try {
    const [settings] = await db
      .select({
        announcement: storeSettings.announcement,
        storeOpen: storeSettings.storeOpen,
        maintenanceMode: storeSettings.maintenanceMode,
      })
      .from(storeSettings)
      .where(eq(storeSettings.id, "main"))
      .limit(1);

    res.json({
      settings: settings ?? {
        announcement: null,
        storeOpen: true,
        maintenanceMode: false,
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get all active products and their available variants.
router.get("/", async (_req, res, next) => {
  try {
    const productRows = await db
      .select()
      .from(products)
      .where(eq(products.active, true))
      .orderBy(asc(products.name));

    const variantRows = await db
      .select({
        id: productVariants.id,
        productId: productVariants.productId,
        color: productVariants.color,
        size: productVariants.size,
        sku: productVariants.sku,
        stockQuantity: productVariants.stockQuantity,
      })
      .from(productVariants)
      .where(eq(productVariants.active, true));

    const catalogue = productRows.map((product) => ({
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      category: product.category,
      pricePesewas: product.pricePesewas,
      imagePath: product.imagePath,
      gallery: product.gallery ?? [],
      currency: "GHS",
      variants: variantRows
        .filter((variant) => variant.productId === product.id)
        .map((variant) => ({
          id: variant.id,
          color: variant.color,
          size: variant.size,
          sku: variant.sku,
          stockQuantity: variant.stockQuantity,
          available: variant.stockQuantity > 0,
        })),
    }));

    res.json({ products: catalogue });
  } catch (error) {
    next(error);
  }
});

export default router;
