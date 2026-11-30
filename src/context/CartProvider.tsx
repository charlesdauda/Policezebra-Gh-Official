
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router-dom";

import { useProductCatalog } from "../admin/context/useProductCatalog";

import {
  CartContext,
  MAX_QTY,
  cartKey,
  type CartContextValue,
  type CartLine,
} from "./cartContext";

interface StoredItem {
  productId: string;
  color: string;
  size: string;
  qty: number;
}

const STORAGE_KEY = "policezebra-cart";

const load = (): StoredItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) return [];

    return parsed.filter(
      (i): i is StoredItem =>
        !!i &&
        typeof i.productId === "string" &&
        typeof i.color === "string" &&
        typeof i.size === "string" &&
        Number.isFinite(i.qty) &&
        i.qty >= 1
    );
  } catch {
    return [];
  }
};

export const CartProvider = ({
  children,
}: {
  children: ReactNode;
}) => {
  const { products } = useProductCatalog();

  const [stored, setStored] = useState<StoredItem[]>(load);

  const [toast, setToast] = useState<{
    id: number;
    message: string;
  } | null>(null);

  const timer = useRef<number | undefined>(undefined);

  // Keep the cart between visits
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // Storage unavailable: the cart still works for this visit
    }
  }, [stored]);

  // Clear toast timer when component unmounts
  useEffect(
    () => () => window.clearTimeout(timer.current),
    []
  );

  const notify = useCallback((message: string) => {
    window.clearTimeout(timer.current);

    setToast({
      id: Date.now(),
      message,
    });

    timer.current = window.setTimeout(
      () => setToast(null),
      3200
    );
  }, []);

  // Add a database product to the cart
  const addItem = useCallback(
    (productId: string, color: string, size: string) => {
      const productExists = products.some(
        (product) => product.id === productId
      );

      if (!productExists) return;

      const key = cartKey(productId, color, size);

      setStored((cur) => {
        const exists = cur.some(
          (item) =>
            cartKey(item.productId, item.color, item.size) === key
        );

        if (exists) {
          return cur.map((item) =>
            cartKey(item.productId, item.color, item.size) === key
              ? {
                  ...item,
                  qty: Math.min(item.qty + 1, MAX_QTY),
                }
              : item
          );
        }

        return [
          ...cur,
          {
            productId,
            color,
            size,
            qty: 1,
          },
        ];
      });

      notify("Added to cart");
    },
    [notify, products]
  );

  // Remove an item
  const removeItem = useCallback((key: string) => {
    setStored((cur) =>
      cur.filter(
        (item) =>
          cartKey(item.productId, item.color, item.size) !== key
      )
    );
  }, []);

  // Update quantity
  const setQty = useCallback((key: string, qty: number) => {
    const next = Math.max(1, Math.min(MAX_QTY, qty));

    setStored((cur) =>
      cur.map((item) =>
        cartKey(item.productId, item.color, item.size) === key
          ? {
              ...item,
              qty: next,
            }
          : item
      )
    );
  }, []);

  // Clear entire cart
  const clear = useCallback(() => setStored([]), []);

  // Build cart lines using products from PostgreSQL
  const lines = useMemo<CartLine[]>(
    () =>
      stored.flatMap((item) => {
        const product = products.find(
          (p) => p.id === item.productId
        );

        return product
          ? [
              {
                key: cartKey(
                  item.productId,
                  item.color,
                  item.size
                ),
                product,
                color: item.color,
                size: item.size,
                qty: item.qty,
              },
            ]
          : [];
      }),
    [stored, products]
  );

  // Cart totals
  const value = useMemo<CartContextValue>(
    () => ({
      lines,

      count: lines.reduce(
        (total, line) => total + line.qty,
        0
      ),

      subtotalGhs: lines.reduce(
        (total, line) =>
          total + line.product.ghs * line.qty,
        0
      ),

      subtotalEur: lines.reduce(
        (total, line) =>
          total + line.product.eur * line.qty,
        0
      ),

      addItem,
      removeItem,
      setQty,
      clear,
      notify,
    }),
    [
      lines,
      addItem,
      removeItem,
      setQty,
      clear,
      notify,
    ]
  );

  return (
    <CartContext.Provider value={value}>
      {children}

      {/* Toast notification */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-130 flex w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 items-center gap-3 rounded-lg bg-(--navy) px-4 py-3.5 text-(--white) shadow-2xl"
        >
          <i
            className="ri-checkbox-circle-fill text-[22px]"
            aria-hidden="true"
          />

          <span className="flex-1 text-[14px] font-medium">
            {toast.message}
          </span>

          <Link
            to="/cart"
            onClick={() => setToast(null)}
            className="shrink-0 text-[12px] font-bold uppercase tracking-[0.08em] underline underline-offset-4"
          >
            View cart
          </Link>
        </div>
      )}
    </CartContext.Provider>
  );
};
