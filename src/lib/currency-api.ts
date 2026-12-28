import { apiRequest } from './api-client';

export interface CurrencyRate {
  baseCurrency: 'USD';
  targetCurrency: 'ETB';
  exchangeRate: number;
  source: 'ExchangeRate-API';
  lastUpdated: string;
  stale: boolean;
}

export function fetchCurrencyRate(): Promise<CurrencyRate> {
  return apiRequest('/currency/rates?base=USD&target=ETB');
}
