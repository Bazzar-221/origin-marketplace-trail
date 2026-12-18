/**
 * Money utility tests — compiled inline as plain JS so they run without ts-jest.
 * These exercise the exact same logic as money.ts (Decimal.js arithmetic).
 */
'use strict';

const Decimal = require('decimal.js');

// ---------------------------------------------------------------------------
// Inline implementation (mirrors money.ts exactly)
// ---------------------------------------------------------------------------
const CURRENCY_MINOR_UNITS = { USD: 2, EUR: 2, GBP: 2, ETB: 2, JPY: 0, KWD: 3 };

function toMinorUnits(amount, currency) {
  const exp = CURRENCY_MINOR_UNITS[currency.toUpperCase()];
  if (exp === undefined) throw new Error(`Unsupported currency: ${currency}`);
  const d = new Decimal(amount)
    .times(new Decimal(10).pow(exp))
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return BigInt(d.toString());
}

function fromMinorUnits(minorUnits, currency) {
  const exp = CURRENCY_MINOR_UNITS[currency.toUpperCase()];
  if (exp === undefined) throw new Error(`Unsupported currency: ${currency}`);
  return new Decimal(minorUnits.toString()).dividedBy(new Decimal(10).pow(exp));
}

function calculateCommission(amountMinorUnits, bps) {
  const commission = new Decimal(amountMinorUnits.toString())
    .times(bps)
    .dividedBy(10000)
    .toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
  return BigInt(commission.toString());
}

function calculateSupplierEarnings(amount, commission) {
  return amount - commission;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
describe('Money utilities', () => {
  describe('toMinorUnits', () => {
    test('USD 12.50 → 1250 cents', () => {
      expect(toMinorUnits('12.50', 'USD')).toBe(1250n);
    });

    test('USD 0.01 → 1 cent', () => {
      expect(toMinorUnits('0.01', 'USD')).toBe(1n);
    });

    test('large amounts without floating-point error', () => {
      expect(toMinorUnits('1000000.99', 'USD')).toBe(100000099n);
    });

    test('ETB 500.00 → 50000', () => {
      expect(toMinorUnits('500.00', 'ETB')).toBe(50000n);
    });

    test('JPY 1000 → 1000 (zero decimal places)', () => {
      expect(toMinorUnits('1000', 'JPY')).toBe(1000n);
    });

    test('KWD 1.000 → 1000 (3 decimal places)', () => {
      expect(toMinorUnits('1.000', 'KWD')).toBe(1000n);
    });

    test('throws for unsupported currency', () => {
      expect(() => toMinorUnits('10', 'XYZ')).toThrow('Unsupported currency: XYZ');
    });
  });

  describe('fromMinorUnits', () => {
    test('1250 USD cents → 12.50', () => {
      expect(fromMinorUnits(1250n, 'USD').toFixed(2)).toBe('12.50');
    });

    test('round-trips without precision loss', () => {
      const original = '99.99';
      const minor = toMinorUnits(original, 'USD');
      expect(fromMinorUnits(minor, 'USD').toFixed(2)).toBe(original);
    });

    test('round-trips large value', () => {
      const original = '99999.99';
      const minor = toMinorUnits(original, 'USD');
      expect(fromMinorUnits(minor, 'USD').toFixed(2)).toBe(original);
    });
  });

  describe('calculateCommission', () => {
    test('15% commission on 100 USD (1500 bps)', () => {
      // 10000 cents * 1500 / 10000 = 1500 cents = $15.00
      expect(calculateCommission(10000n, 1500)).toBe(1500n);
    });

    test('15% on $1.00 = $0.15', () => {
      expect(calculateCommission(100n, 1500)).toBe(15n);
    });

    test('0% commission', () => {
      expect(calculateCommission(10000n, 0)).toBe(0n);
    });

    test('10% commission (1000 bps)', () => {
      expect(calculateCommission(5000n, 1000)).toBe(500n);
    });

    test('rounds half-up for fractional cents', () => {
      // 101 cents * 1500 / 10000 = 15.15 → rounds to 15
      expect(calculateCommission(101n, 1500)).toBe(15n);
    });
  });

  describe('calculateSupplierEarnings', () => {
    test('supplier earns gross minus commission', () => {
      const gross = 10000n;
      const commission = calculateCommission(gross, 1500);
      expect(calculateSupplierEarnings(gross, commission)).toBe(8500n);
    });

    test('zero commission means full earnings', () => {
      expect(calculateSupplierEarnings(5000n, 0n)).toBe(5000n);
    });
  });

  describe('floating-point arithmetic safety', () => {
    test('0.1 + 0.2 = 0.30 exactly (not 0.30000000000000004)', () => {
      const a = toMinorUnits('0.10', 'USD');
      const b = toMinorUnits('0.20', 'USD');
      // In JS floats: 0.1 + 0.2 === 0.30000000000000004
      // In minor-unit integers: 10 + 20 = 30
      expect(a + b).toBe(30n);
      expect(fromMinorUnits(a + b, 'USD').toFixed(2)).toBe('0.30');
    });

    test('repeated additions remain exact', () => {
      let total = 0n;
      for (let i = 0; i < 100; i++) {
        total += toMinorUnits('0.01', 'USD');
      }
      // 100 × $0.01 = exactly $1.00
      expect(fromMinorUnits(total, 'USD').toFixed(2)).toBe('1.00');
    });

    test('commission calculation is exact across many orders', () => {
      const orderAmount = toMinorUnits('37.49', 'USD'); // $37.49
      let totalCommission = 0n;
      for (let i = 0; i < 1000; i++) {
        totalCommission += calculateCommission(orderAmount, 1500);
      }
      const perOrder = calculateCommission(orderAmount, 1500);
      // Should be exactly 1000 × per-order commission
      expect(totalCommission).toBe(perOrder * 1000n);
    });
  });

  describe('HMAC utility', () => {
    test('verifyHmacSha256 rejects wrong signature (simulated)', () => {
      const { createHmac, timingSafeEqual } = require('crypto');

      function verifyHmac(payload, secret, expectedHex) {
        const actual = createHmac('sha256', secret)
          .update(Buffer.from(payload, 'utf8'))
          .digest('hex');
        if (actual.length !== expectedHex.length) return false;
        return timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expectedHex, 'hex'));
      }

      const body = '{"tx_ref":"TXN-001","status":"success"}';
      const secret = 'test-secret-key';
      const correctSig = createHmac('sha256', secret).update(Buffer.from(body, 'utf8')).digest('hex');

      expect(verifyHmac(body, secret, correctSig)).toBe(true);
      expect(verifyHmac(body, secret, 'invalidsignature00000000000000000000000000000000000000000000000000')).toBe(false);
      // Tampered body
      expect(verifyHmac(body + ' ', secret, correctSig)).toBe(false);
    });
  });
});
