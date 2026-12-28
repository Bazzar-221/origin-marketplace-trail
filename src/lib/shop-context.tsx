import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatDisplayAmount, formatDisplayMinor, type Currency } from "@/lib/currency";
import { fetchCurrencyRate, type CurrencyRate } from "@/lib/currency-api";
import { useAccount } from "@/lib/account-context";
import {
  fetchCart,
  addToDbCart,
  updateDbCartItem,
  removeDbCartItem,
  type DbCart,
} from "@/lib/cart-api";

export type Language = "EN" | "AM" | "FR";

function canUseCart(role: string | undefined): boolean {
  return role === "buyer" || role === "wholesale-buyer" || role === "seller";
}

interface ShopState {
  currency: Currency;
  setCurrency: (c: Currency) => void;
  currencyRate: CurrencyRate | null;
  currencyRateLoading: boolean;
  currencyRateError: string | null;
  formatPrice: (amount: string | number, sourceCurrency?: string) => string;
  formatMinorPrice: (minorUnits: string | number | bigint, sourceCurrency?: string) => string;
  language: Language;
  setLanguage: (l: Language) => void;
  // In-memory guest cart (also used by catalog product cards for instant feedback)
  cart: Record<string, number>;
  cartCount: number;
  addToCart: (id: string) => Promise<void>;
  setQuantity: (id: string, qty: number) => void;
  wishlist: string[];
  toggleWishlist: (id: string) => boolean;
  // Backend DB cart (authenticated buyers only)
  dbCart: DbCart | null;
  dbCartLoading: boolean;
  dbCartError: string | null;
  refreshCart: () => Promise<void>;
}

const ShopContext = createContext<ShopState | null>(null);

export function ShopProvider({ children }: { children: ReactNode }) {
  const { account, ready: accountReady } = useAccount();

  const [currency, setCurrencyState] = useState<Currency>("USD");
  const [currencyRate, setCurrencyRate] = useState<CurrencyRate | null>(null);
  const [currencyRateLoading, setCurrencyRateLoading] = useState(false);
  const [currencyRateError, setCurrencyRateError] = useState<string | null>(null);
  const [currencyRateCheckedAt, setCurrencyRateCheckedAt] = useState(0);
  const [language, setLanguage] = useState<Language>("EN");

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next);
    if (typeof window !== "undefined") window.localStorage.setItem("origin_currency", next);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem("origin_currency");
    if (stored === "USD" || stored === "ETB") setCurrencyState(stored);
  }, []);

  useEffect(() => {
    if (currency !== "ETB" || (currencyRateCheckedAt > 0 && Date.now() - currencyRateCheckedAt < 30 * 60 * 1000)) return;
    let active = true;
    setCurrencyRateLoading(true);
    setCurrencyRateError(null);
    fetchCurrencyRate()
      .then((rate) => {
        if (active && Number.isFinite(rate.exchangeRate) && rate.exchangeRate > 0) {
          setCurrencyRate(rate);
          setCurrencyRateCheckedAt(Date.now());
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCurrencyRateCheckedAt(Date.now());
          setCurrencyRate((cached) => cached && Date.now() - Date.parse(cached.lastUpdated) <= 24 * 60 * 60 * 1000
            ? { ...cached, stale: true }
            : null);
          setCurrencyRateError(error instanceof Error ? error.message : "Exchange rate is unavailable.");
        }
      })
      .finally(() => { if (active) setCurrencyRateLoading(false); });
    return () => { active = false; };
  }, [currency, currencyRateCheckedAt]);

  const formatPrice = useCallback(
    (amount: string | number, sourceCurrency = 'USD') =>
      formatDisplayAmount(amount, sourceCurrency, currency, currencyRate?.exchangeRate ?? null),
    [currency, currencyRate],
  );
  const formatMinorPrice = useCallback(
    (minorUnits: string | number | bigint, sourceCurrency = 'USD') =>
      formatDisplayMinor(String(minorUnits), sourceCurrency, currency, currencyRate?.exchangeRate ?? null),
    [currency, currencyRate],
  );

  // --- Guest in-memory cart ---
  const [cart, setCart] = useState<Record<string, number>>({});
  const [wishlist, setWishlist] = useState<string[]>([]);

  // --- Authenticated DB cart ---
  const [dbCart, setDbCart] = useState<DbCart | null>(null);
  const [dbCartLoading, setDbCartLoading] = useState(false);
  const [dbCartError, setDbCartError] = useState<string | null>(null);

  // Track whether we have already merged the guest cart after sign-in
  const mergedRef = useRef(false);

  const loadCart = useCallback(async () => {
    setDbCartLoading(true);
    setDbCartError(null);
    try {
      const data = await fetchCart();
      setDbCart(data);
    } catch (error) {
      setDbCartError(error instanceof Error ? error.message : "Could not load your cart.");
      throw error;
    } finally {
      setDbCartLoading(false);
    }
  }, []);

  // Merge guest cart into the DB cart once, right after sign-in
  const mergeGuestCart = useCallback(
    async (guestCart: Record<string, number>) => {
      const entries = Object.entries(guestCart).filter(([, qty]) => qty > 0);
      if (entries.length === 0) return;
      const results = await Promise.allSettled(
        entries.map(([productId, qty]) => addToDbCart(productId, qty)),
      );
      if (results.every((result) => result.status === "fulfilled")) setCart({});
    },
    [],
  );

  // Load DB cart when the account becomes available — buyers only
  useEffect(() => {
    if (!accountReady) return;
    if (!account || !canUseCart(account.role)) {
      // Sellers, wholesale buyers, and guests don't have a buyer DB cart
      setDbCart(null);
      setDbCartError(null);
      mergedRef.current = false;
      return;
    }
    if (!mergedRef.current) {
      mergedRef.current = true;
      const guestSnapshot = { ...cart };
      // Merge in-memory items then reload; ignore individual item errors
      mergeGuestCart(guestSnapshot).then(loadCart).catch(() => undefined);
    } else {
      loadCart();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountReady, account?.id]);

  // --- Guest/authenticated cart actions ---
  const addToCart = useCallback(
    (id: string) => {
      if (account && canUseCart(account.role)) {
        // Optimistically bump the in-memory count so the badge updates instantly,
        // then sync to the DB. On DB success reload the authoritative cart;
        // on failure keep the optimistic bump (graceful degradation).
        setCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
        return addToDbCart(id, 1).then(loadCart);
      }
      setCart((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
      return Promise.resolve();
    },
    [account, loadCart],
  );

  const setQuantity = useCallback(
    (id: string, qty: number) => {
      if (account) {
        // For DB cart the caller should use updateDbCartItem directly.
        // This path is kept for parity but isn't used by the authenticated cart UI.
        setCart((prev) => {
          const next = { ...prev };
          if (qty <= 0) delete next[id];
          else next[id] = qty;
          return next;
        });
        return;
      }
      setCart((prev) => {
        const next = { ...prev };
        if (qty <= 0) delete next[id];
        else next[id] = qty;
        return next;
      });
    },
    [account],
  );

  const toggleWishlist = useCallback(
    (id: string) => {
      const adding = !wishlist.includes(id);
      setWishlist((prev) => (adding ? [...prev, id] : prev.filter((x) => x !== id)));
      return adding;
    },
    [wishlist],
  );

  const refreshCart = useCallback(() => {
    if (account && canUseCart(account.role)) return loadCart();
    return Promise.resolve();
  }, [account, loadCart]);

  const value = useMemo<ShopState>(() => {
    // cartCount: buyers use DB count + optimistic in-memory; guests use in-memory only
    const dbCartCount = dbCart
      ? dbCart.items.reduce((sum, item) => sum + item.quantity, 0)
      : 0;
    const cartCount = (account && canUseCart(account.role))
      ? dbCartCount
      : Object.values(cart).reduce((sum, n) => sum + n, 0);

    return {
      currency,
      setCurrency,
      currencyRate,
      currencyRateLoading,
      currencyRateError,
      formatPrice,
      formatMinorPrice,
      language,
      setLanguage,
      cart,
      cartCount,
      addToCart,
      setQuantity,
      wishlist,
      toggleWishlist,
      dbCart,
      dbCartLoading,
      dbCartError,
      refreshCart,
    };
  }, [
    currency,
    setCurrency,
    currencyRate,
    currencyRateLoading,
    currencyRateError,
    formatPrice,
    formatMinorPrice,
    language,
    cart,
    account,
    dbCart,
    dbCartLoading,
    dbCartError,
    addToCart,
    setQuantity,
    wishlist,
    toggleWishlist,
    refreshCart,
  ]);

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop(): ShopState {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
