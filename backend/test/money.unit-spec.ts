/**
 * Unit tests for money utilities.
 * Financial calculations must be exact — no floating-point errors.
 */
import {
  toMinorUnits,
  fromMinorUnits,
  calculateCommission,
  calculateSupplierEarnings,
  formatMinorUnits,
} from '../src/common/utilities/money';

describe('Money utilities', () => {
  describe('toMinorUnits', () => {
    it('converts USD 12.50 to 1250 cents', () => {
      expect(toMinorUnits('12.50', 'USD')).toBe(1250n);
    });

    it('converts USD 0.01 to 1 cent', () => {
      expect(toMinorUnits('0.01', 'USD')).toBe(1n);
    });

    it('handles large amounts without floating-point error', () => {
      expect(toMinorUnits('1000000.99', 'USD')).toBe(100000099n);
    });

    it('converts ETB 500.00 to 50000 cents', () => {
      expect(toMinorUnits('500.00', 'ETB')).toBe(50000n);
    });

    it('throws for unsupported currency', () => {
      expect(() => toMinorUnits('10', 'XYZ')).toThrow('Unsupported currency');
    });
  });

  describe('fromMinorUnits', () => {
    it('converts 1250 USD cents back to 12.50', () => {
      const d = fromMinorUnits(1250n, 'USD');
      expect(d.toFixed(2)).toBe('12.50');
    });

    it('round-trips without precision loss', () => {
      const original = '99.99';
      const minor = toMinorUnits(original, 'USD');
      const back = fromMinorUnits(minor, 'USD');
      expect(back.toFixed(2)).toBe(original);
    });
  });

  describe('calculateCommission', () => {
    it('calculates 15% commission correctly (1500 bps)', () => {
      // 100 USD = 10000 cents; 15% = 1500 cents
      expect(calculateCommission(10000n, 1500)).toBe(1500n);
    });

    it('calculates commission with rounding', () => {
      // 1 USD = 100 cents; 15% = 15 cents
      expect(calculateCommission(100n, 1500)).toBe(15n);
    });

    it('calculates 0% commission', () => {
      expect(calculateCommission(10000n, 0)).toBe(0n);
    });
  });

  describe('calculateSupplierEarnings', () => {
    it('subtracts commission from gross', () => {
      const gross = 10000n;
      const commission = calculateCommission(gross, 1500);
      expect(calculateSupplierEarnings(gross, commission)).toBe(8500n);
    });
  });

  describe('no floating-point arithmetic', () => {
    it('0.1 + 0.2 would be 0.30000...4 in JS float but exact in minor units', () => {
      const a = toMinorUnits('0.10', 'USD');
      const b = toMinorUnits('0.20', 'USD');
      expect(a + b).toBe(30n); // exactly 30 cents, not 29.999... cents
    });
  });
});
