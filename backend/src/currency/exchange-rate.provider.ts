import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { AppConfig } from '../config/configuration';

interface ExchangeRateApiResponse {
  result?: string;
  'error-type'?: string;
  base_code?: string;
  conversion_rates?: Record<string, number>;
  time_last_update_unix?: number;
  time_next_update_unix?: number;
}

export interface ProviderRate {
  baseCurrency: string;
  targetCurrency: string;
  exchangeRate: number;
  lastUpdated: Date;
  nextUpdate: Date | null;
}

@Injectable()
export class ExchangeRateProvider {
  private readonly logger = new Logger(ExchangeRateProvider.name);
  private readonly http: AxiosInstance;
  private readonly baseUrl: URL;
  private readonly apiKey: string;

  constructor(config: ConfigService<AppConfig>) {
    const fx = config.get('fx', { infer: true })!;
    this.apiKey = fx.apiKey ?? '';
    this.baseUrl = new URL(fx.apiUrl || 'https://v6.exchangerate-api.com/v6');
    if (this.baseUrl.protocol !== 'https:' || this.baseUrl.hostname !== 'v6.exchangerate-api.com') {
      throw new Error('FX_API_URL must use the official HTTPS ExchangeRate-API v6 host.');
    }
    this.http = axios.create({ timeout: 10_000, headers: { Accept: 'application/json' } });
  }

  async fetchRate(baseCurrency: string, targetCurrency: string): Promise<ProviderRate> {
    if (!this.apiKey) throw new ServiceUnavailableException('Exchange-rate service is not configured.');
    const base = baseCurrency.toUpperCase();
    const target = targetCurrency.toUpperCase();
    const url = new URL(`${encodeURIComponent(this.apiKey)}/latest/${encodeURIComponent(base)}`, `${this.baseUrl.toString().replace(/\/$/, '')}/`);
    try {
      const response = await this.http.get<ExchangeRateApiResponse>(url.toString());
      const body = response.data;
      const exchangeRate = body?.conversion_rates?.[target];
      const providerUnix = body?.time_last_update_unix;
      const nowUnix = Date.now() / 1000;
      if (
        body?.result !== 'success' || body.base_code !== base ||
        typeof exchangeRate !== 'number' || !Number.isFinite(exchangeRate) || exchangeRate <= 0 ||
        typeof providerUnix !== 'number' || !Number.isFinite(providerUnix) || providerUnix <= 0 || providerUnix > nowUnix + 300
      ) {
        const code = body?.['error-type'] ?? 'invalid-response';
        this.logger.warn(`ExchangeRate-API returned an unusable rate (${code}).`);
        throw new ServiceUnavailableException('Exchange-rate provider returned an invalid rate.');
      }
      return {
        baseCurrency: base,
        targetCurrency: target,
        exchangeRate,
        lastUpdated: new Date(providerUnix * 1000),
        nextUpdate: typeof body.time_next_update_unix === 'number' && body.time_next_update_unix > 0
          ? new Date(body.time_next_update_unix * 1000)
          : null,
      };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      const code = axios.isAxiosError(error) ? error.code : undefined;
      // No URLs, request config, provider body, or credential are logged.
      this.logger.warn(`ExchangeRate-API request failed${status ? ` (HTTP ${status})` : ''}${code ? ` (${code})` : ''}.`);
      throw new ServiceUnavailableException(
        status === 401 || status === 403
          ? 'Exchange-rate credentials were rejected by the provider.'
          : status === 429
            ? 'Exchange-rate provider rate limit reached. Try again shortly.'
            : 'Exchange-rate provider is temporarily unavailable.',
      );
    }
  }
}
