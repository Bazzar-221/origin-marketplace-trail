import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchCurrencyRate } from '@/lib/currency-api';

describe('currency rates API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('reads the rate from the standard backend success/data response envelope', async () => {
    const response = {
      baseCurrency: 'USD', targetCurrency: 'ETB', exchangeRate: 161.3669,
      source: 'ExchangeRate-API', lastUpdated: '2026-12-26T00:00:01.000Z', stale: false,
    };
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true, data: response, timestamp: '2026-12-26T00:01:00.000Z',
    }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchCurrencyRate()).resolves.toEqual(response);
    expect(fetchMock.mock.calls[0]?.[0]).toMatch(/\/currency\/rates\?base=USD&target=ETB$/);
  });
});
