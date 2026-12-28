import Decimal from 'decimal.js';

export type Currency = 'USD' | 'ETB';
export const currencies: Currency[] = ['USD', 'ETB'];
export const currencySymbols: Record<Currency, string> = { USD: '$', ETB: 'Br' };
export const currencyLabels: Record<Currency, string> = {
  USD: 'US Dollar ($)',
  ETB: 'Ethiopian Birr (Br)',
};

function toDisplayAmount(
  amount: Decimal.Value,
  sourceCurrency: string,
  targetCurrency: Currency,
  usdToEtbRate: number | null,
): Decimal | null {
  const source = sourceCurrency.toUpperCase();
  let value = new Decimal(amount);
  if (!value.isFinite()) return null;
  if (source === targetCurrency) return value;
  if (source === 'USD' && targetCurrency === 'ETB') {
    if (usdToEtbRate == null || !Number.isFinite(usdToEtbRate) || usdToEtbRate <= 0) return null;
    return value.mul(new Decimal(String(usdToEtbRate)));
  }
  if (source === 'ETB' && targetCurrency === 'USD') {
    if (usdToEtbRate == null || !Number.isFinite(usdToEtbRate) || usdToEtbRate <= 0) return null;
    return value.div(new Decimal(String(usdToEtbRate)));
  }
  return null;
}

function formatAmount(value: Decimal, currency: Currency): string {
  const rounded = value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (currency === 'ETB') {
    return `Br ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rounded.toNumber())}`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded.toNumber());
}

/** Convert from the original product amount each render; no converted value is re-used as input. */
export function formatDisplayAmount(
  amount: Decimal.Value,
  sourceCurrency: string,
  targetCurrency: Currency,
  usdToEtbRate: number | null,
): string {
  const converted = toDisplayAmount(amount, sourceCurrency, targetCurrency, usdToEtbRate);
  return converted ? formatAmount(converted, targetCurrency) : `${currencySymbols[targetCurrency]} rate unavailable`;
}

/** Minor-unit variant for database catalog prices and cart/order snapshots. */
export function formatDisplayMinor(
  minorUnits: Decimal.Value,
  sourceCurrency: string,
  targetCurrency: Currency,
  usdToEtbRate: number | null,
): string {
  const converted = toDisplayAmount(new Decimal(minorUnits).div(100), sourceCurrency, targetCurrency, usdToEtbRate);
  return converted ? formatAmount(converted, targetCurrency) : `${currencySymbols[targetCurrency]} rate unavailable`;
}

export function convertMinorUnits(
  minorUnits: Decimal.Value,
  sourceCurrency: string,
  targetCurrency: Currency,
  usdToEtbRate: number | null,
): string | null {
  const converted = toDisplayAmount(new Decimal(minorUnits).div(100), sourceCurrency, targetCurrency, usdToEtbRate);
  if (!converted) return null;
  return converted.toDecimalPlaces(2, Decimal.ROUND_HALF_UP).mul(100).toFixed(0);
}

export function conversionNotice(rate: number, lastUpdated: string, stale = false): string {
  const formatted = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(rate);
  return `1 USD = Br ${formatted} · ExchangeRate-API${stale ? ' · Recent cached rate' : ''} · Last updated: ${new Date(lastUpdated).toLocaleString()} · Indicative rate, not an official bank settlement rate`;
}
