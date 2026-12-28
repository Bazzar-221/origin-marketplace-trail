import { describe, expect, it } from 'vitest';
import { convertMinorUnits, formatDisplayAmount, formatDisplayMinor } from '@/lib/currency';

describe('USD/ETB display conversion', () => {
  it('converts original USD catalog prices with decimal-safe rounding', () => {
    expect(convertMinorUnits('2000', 'USD', 'ETB', 161.3669)).toBe('322734');
    expect(formatDisplayMinor('2000', 'USD', 'ETB', 161.3669)).toContain('3,227.34');
  });

  it('keeps USD prices unchanged and does not convert an already ETB amount twice', () => {
    expect(formatDisplayMinor('2000', 'USD', 'USD', null)).toBe('$20.00');
    expect(formatDisplayMinor('300500', 'ETB', 'ETB', 161.3669)).toContain('3,005.00');
  });

  it('returns an unavailable label instead of inventing a rate', () => {
    expect(formatDisplayAmount('20', 'USD', 'ETB', null)).toBe('Br rate unavailable');
    expect(convertMinorUnits('2000', 'USD', 'ETB', Number.NaN)).toBeNull();
  });
});
