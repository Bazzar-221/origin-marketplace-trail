export type Currency = "USD" | "EUR" | "GBP";

// Fixed demo rates; replace with a live rate source before taking real payments.
export const demoRates: Record<Currency, number> = { USD: 1, EUR: 0.92, GBP: 0.79 };
export const currencySymbols: Record<Currency, string> = { USD: "$", EUR: "€", GBP: "£" };
export const currencies: Currency[] = ["USD", "EUR", "GBP"];

export function formatPrice(priceUsd: number, currency: Currency): string {
  const value = priceUsd * demoRates[currency];
  return `${currencySymbols[currency]}${value.toFixed(2)}`;
}
