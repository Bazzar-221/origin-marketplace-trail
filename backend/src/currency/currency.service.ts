import {
  Injectable, OnModuleDestroy, OnModuleInit, ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../config/configuration';
import { ExchangeRateProvider, ProviderRate } from './exchange-rate.provider';

export interface CurrencyRateResponse {
  baseCurrency: string;
  targetCurrency: string;
  exchangeRate: number;
  source: 'ExchangeRate-API';
  lastUpdated: string;
  stale: boolean;
}

interface CachedRate extends ProviderRate {
  fetchedAt: number;
}

@Injectable()
export class CurrencyService implements OnModuleInit, OnModuleDestroy {
  private readonly cache = new Map<string, CachedRate>();
  private readonly ttlMs: number;
  private readonly nodeEnv: string;
  private refreshTimer?: NodeJS.Timeout;

  constructor(
    private readonly provider: ExchangeRateProvider,
    config: ConfigService<AppConfig>,
  ) {
    this.ttlMs = (config.get('fx.cacheTtlHours', { infer: true }) ?? 12) * 60 * 60 * 1000;
    this.nodeEnv = config.get('nodeEnv', { infer: true }) ?? 'development';
  }

  onModuleInit() {
    if (this.nodeEnv === 'test') return;
    // Warm the one supported conversion without delaying Nest startup.
    void this.refresh('USD', 'ETB').catch(() => undefined);
    this.refreshTimer = setInterval(() => {
      const cached = this.cache.get('USD:ETB');
      if (!cached || Date.now() - cached.fetchedAt >= this.ttlMs) {
        void this.refresh('USD', 'ETB').catch(() => undefined);
      }
    }, Math.min(this.ttlMs, 60 * 60 * 1000));
    this.refreshTimer.unref?.();
  }

  onModuleDestroy() {
    if (this.refreshTimer) clearInterval(this.refreshTimer);
  }

  async getRate(baseCurrency: string, targetCurrency: string, forCheckout = false): Promise<CurrencyRateResponse> {
    const base = baseCurrency.trim().toUpperCase();
    const target = targetCurrency.trim().toUpperCase();
    if (base !== 'USD' || target !== 'ETB') {
      throw new ServiceUnavailableException('Only the configured USD to ETB conversion is available.');
    }
    const key = `${base}:${target}`;
    const current = this.cache.get(key);
    const now = Date.now();
    if (current && now - current.fetchedAt < this.ttlMs && this.isProviderRateFresh(current, now)) {
      return this.toResponse(current, false);
    }

    try {
      const refreshed = await this.refresh(base, target);
      if (!this.isProviderRateFresh(refreshed, Date.now())) {
        throw new ServiceUnavailableException('The latest exchange rate is too old to use for checkout.');
      }
      return this.toResponse(refreshed, false);
    } catch (error) {
      if (forCheckout) {
        if (error instanceof ServiceUnavailableException && error.message.includes('too old')) throw error;
        throw new ServiceUnavailableException('A fresh USD to ETB rate is unavailable. Checkout in ETB is paused; try again later.');
      }
      const fallback = this.cache.get(key);
      if (fallback && now - fallback.fetchedAt <= this.ttlMs * 2 && this.isProviderRateFresh(fallback, now)) {
        return this.toResponse(fallback, true);
      }
      throw error instanceof ServiceUnavailableException
        ? error
        : new ServiceUnavailableException('A current exchange rate is unavailable.');
    }
  }

  private async refresh(baseCurrency: string, targetCurrency: string): Promise<CachedRate> {
    const rate = await this.provider.fetchRate(baseCurrency, targetCurrency);
    const cached: CachedRate = { ...rate, fetchedAt: Date.now() };
    this.cache.set(`${baseCurrency}:${targetCurrency}`, cached);
    return cached;
  }

  private isProviderRateFresh(rate: CachedRate, now: number): boolean {
    const maxAge = this.ttlMs * 2;
    const age = now - rate.lastUpdated.getTime();
    return age >= 0 && age <= maxAge;
  }

  private toResponse(rate: CachedRate, stale: boolean): CurrencyRateResponse {
    return {
      baseCurrency: rate.baseCurrency,
      targetCurrency: rate.targetCurrency,
      exchangeRate: rate.exchangeRate,
      source: 'ExchangeRate-API',
      lastUpdated: rate.lastUpdated.toISOString(),
      stale,
    };
  }
}
