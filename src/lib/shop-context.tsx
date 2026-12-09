import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { Currency } from "@/lib/currency";

export type Language = "EN" | "AM" | "FR";

interface ShopState {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  cart: Record<string, number>;
  cartCount: number;
  addToCart: (id: string) => void;
  setQuantity: (id: string, qty: number) => void;
  wishlist: string[];
  toggleWishlist: (id: string) => boolean;
}

const ShopContext = createContext<ShopState | null>(null);

// In-memory demo state: resets on reload until accounts and a saved cart exist.
export function ShopProvider({ children }: { children: ReactNode }) {
  const [currency, setCurrency] = useState<Currency>("USD");
  const [language, setLanguage] = useState<Language>("EN");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);

  const addToCart = useCallback((id: string) => {
    setCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }, []);

  const setQuantity = useCallback((id: string, qty: number) => {
    setCart((prev) => {
      const next = { ...prev };
      if (qty <= 0) delete next[id];
      else next[id] = qty;
      return next;
    });
  }, []);

  const toggleWishlist = useCallback(
    (id: string) => {
      const adding = !wishlist.includes(id);
      setWishlist((prev) => (adding ? [...prev, id] : prev.filter((x) => x !== id)));
      return adding;
    },
    [wishlist],
  );

  const value = useMemo<ShopState>(() => {
    const cartCount = Object.values(cart).reduce((sum, n) => sum + n, 0);
    return {
      currency,
      setCurrency,
      language,
      setLanguage,
      cart,
      cartCount,
      addToCart,
      setQuantity,
      wishlist,
      toggleWishlist,
    };
  }, [currency, language, cart, wishlist, addToCart, setQuantity, toggleWishlist]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
