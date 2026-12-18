/**
 * Money utilities for ORIGIN.
 *
 * All monetary amounts are stored and transported as INTEGER minor units
 * (e.g. cents for USD, pence for GBP) to avoid floating-point arithmetic.
 * Never store or calculate money as JavaScript number floats.
 */
import Decimal from 'decimal.js';

/** ISO 4217 currencies supported, with their minor-unit exponent (decimal places). */
export const CURRENCY_MINOR_UNITS: Record<string, number> = {
  USD: 2,
  EUR: 2,
  GBP: 2,
  ETB: 2, // Ethiopian Birr
  JPY: 0,
  KWD: 3,
};

/**
 * Convert a human-readable decimal amount (e.g. 12.50) to integer minor units (e.g. 1250).
 * Uses Decimal.js for exact arithmetic.
 */
export function toMinorUnits(amount: string | number, currency: string): bigint {
  const exp = CURRENCY_MINOR_UNITS[currency.toUpperCase()];
  if (exp === undefined) {
    throw new Error(`Unsupported currency: ${currency}`);
  }
  const d = new Decimal(amount).times(new Decimal(10).pow(exp)).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return BigInt(d.toString());
}

/**
 * Convert integer minor units back to a Decimal for display.
 */
export function fromMinorUnits(minorUnits: bigint, currency: string): Decimal {
  const exp = CURRENCY_MINOR_UNITS[currency.toUpperCase()];
  if (exp === undefined) {
    throw new Error(`Unsupported currency: ${currency}`);
  }
  return new Decimal(minorUnits.toString()).dividedBy(new Decimal(10).pow(exp));
}

/**
 * Format minor units as a human-readable string (e.g. "12.50").
 */
export function formatMinorUnits(minorUnits: bigint, currency: string): string {
  return fromMinorUnits(minorUnits, currency).toFixed(CURRENCY_MINOR_UNITS[currency.toUpperCase()] ?? 2);
}

/**
 * Calculate commission from an amount using basis points.
 * 1 basis point = 0.01 %. 1500 bps = 15 %.
 * Returns integer minor units, rounded half-up.
 */
export function calculateCommission(amountMinorUnits: bigint, bps: number): bigint {
  const commission = new Decimal(amountMinorUnits.toString())
    .times(bps)
    .dividedBy(10000)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return BigInt(commission.toString());
}

/**
 * Supplier earnings = gross amount - commission.
 */
export function calculateSupplierEarnings(
  amountMinorUnits: bigint,
  commissionMinorUnits: bigint,
): bigint {
  return amountMinorUnits - commissionMinorUnits;
}

/** Validate that an amount in minor units is positive. */
export function assertPositiveAmount(amount: bigint, label = 'Amount'): void {
  if (amount <= 0n) {
    throw new Error(`${label} must be positive, got ${amount}`);
  }
}
