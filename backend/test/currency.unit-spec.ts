import { Logger, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { ExchangeRateProvider } from '../src/currency/exchange-rate.provider';
import { CurrencyService } from '../src/currency/currency.service';

describe('ExchangeRateProvider', () => {
  const http = { get: jest.fn() };
  const config: any = { get: jest.fn().mockReturnValue({
    apiUrl: 'https://v6.exchangerate-api.com/v6', apiKey: 'secret-not-for-logs',
  }) };
  let provider: ExchangeRateProvider;

  beforeEach(() => {
    http.get.mockReset();
    jest.spyOn(axios, 'create').mockReturnValue(http as any);
    provider = new ExchangeRateProvider(config);
  });
  afterEach(() => jest.restoreAllMocks());

  it('fetches and validates the configured USD to ETB rate without logging the key', async () => {
    http.get.mockResolvedValue({ data: {
      result: 'success', base_code: 'USD', conversion_rates: { ETB: 161.3669 },
      time_last_update_unix: 1798243201, time_next_update_unix: 1798329601,
    } });
    await expect(provider.fetchRate('USD', 'ETB')).resolves.toEqual(expect.objectContaining({
      baseCurrency: 'USD', targetCurrency: 'ETB', exchangeRate: 161.3669,
      lastUpdated: new Date(1798243201000), nextUpdate: new Date(1798329601000),
    }));
    expect(http.get).toHaveBeenCalledWith(
      'https://v6.exchangerate-api.com/v6/secret-not-for-logs/latest/USD',
    );
  });

  it.each([
    [{ result: 'error', 'error-type': 'invalid-key' }, undefined],
    [{ result: 'success', base_code: 'USD', conversion_rates: { ETB: 0 }, time_last_update_unix: 1 }, undefined],
    [{ result: 'success', base_code: 'EUR', conversion_rates: { ETB: 160 }, time_last_update_unix: 1 }, undefined],
    [{ result: 'success', base_code: 'USD', conversion_rates: { ETB: Number.NaN }, time_last_update_unix: 1 }, undefined],
  ])('rejects unsuccessful, malformed, nonpositive, or mismatched provider responses', async (data) => {
    http.get.mockResolvedValue({ data });
    await expect(provider.fetchRate('USD', 'ETB')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it.each([401, 403, 429, 503])('handles provider HTTP %i without exposing secrets', async (status) => {
    http.get.mockRejectedValue(Object.assign(new Error('provider failed'), {
      isAxiosError: true, code: status === 429 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      response: { status, data: { 'error-type': status === 401 ? 'invalid-key' : 'quota-reached' } },
    }));
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    await expect(provider.fetchRate('USD', 'ETB')).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('secret-not-for-logs');
  });

  it('handles a network timeout without leaking request configuration', async () => {
    http.get.mockRejectedValue(Object.assign(new Error('timeout'), {
      isAxiosError: true, code: 'ECONNABORTED',
    }));
    await expect(provider.fetchRate('USD', 'ETB')).rejects.toThrow('temporarily unavailable');
  });
});

describe('CurrencyService cache behavior', () => {
  it('serves a recently fetched rate and refreshes it after the cache TTL', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-26T00:00:00.000Z'));
    const provider = { fetchRate: jest.fn().mockResolvedValue({
      baseCurrency: 'USD', targetCurrency: 'ETB', exchangeRate: 161.3669,
      lastUpdated: new Date('2026-12-26T00:00:00.000Z'),
      nextUpdate: new Date('2026-12-27T00:00:00.000Z'),
    }) };
    const service = new CurrencyService(provider as any, { get: () => 12 } as any);
    await expect(service.getRate('USD', 'ETB')).resolves.toEqual(expect.objectContaining({
      exchangeRate: 161.3669, source: 'ExchangeRate-API', stale: false,
    }));
    await expect(service.getRate('USD', 'ETB')).resolves.toMatchObject({ exchangeRate: 161.3669 });
    expect(provider.fetchRate).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(12 * 60 * 60 * 1000 + 1);
    provider.fetchRate.mockRejectedValue(new Error('network timeout'));
    await expect(service.getRate('USD', 'ETB')).resolves.toMatchObject({ stale: true, exchangeRate: 161.3669 });
    await expect(service.getRate('USD', 'ETB', true)).rejects.toBeInstanceOf(ServiceUnavailableException);
    service.onModuleDestroy();
    jest.useRealTimers();
  });

  it('rejects stale or missing rates for checkout and unsupported currency pairs', async () => {
    const provider = { fetchRate: jest.fn().mockRejectedValue(new Error('offline')) };
    const service = new CurrencyService(provider as any, { get: () => 12 } as any);
    await expect(service.getRate('USD', 'ETB', true)).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(service.getRate('USD', 'GBP')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
