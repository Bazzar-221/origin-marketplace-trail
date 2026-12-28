/** Chapa API v2 hosted checkout provider. */
import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';
import { isIP } from 'node:net';
import {
  IPaymentProvider,
  InitPaymentInput,
  InitPaymentResult,
  VerifyPaymentResult,
  RefundInput,
  RefundResult,
} from './payment-provider.interface';
import { AppConfig } from '../../config/configuration';

interface ChapaInitResponse {
  status: string;
  message?: string;
  data?: {
    checkout_url?: string;
    chapa_reference?: string;
    merchant_reference?: string;
  };
}

interface ChapaVerifyResponse {
  status: string;
  message?: string;
  data?: {
    status: string;
    amount: string | number;
    currency: string;
    chapa_reference?: string;
    merchant_reference?: string;
  };
}

interface ChapaMethodsResponse {
  status: string;
  message?: string;
  data?: Array<{
    name?: string;
    slug?: string;
    can_process_payments?: boolean;
    can_process_direct_charge?: boolean;
    supported_currencies?: Record<string, {
      default_min?: number;
      default_max?: number;
      countries?: Record<string, {
        is_enabled?: boolean;
        min_amount?: number;
        max_amount?: number;
      }>;
    }>;
  }>;
}

export interface ChapaAvailablePaymentMethod {
  name: string;
  slug: string;
  canProcessPayments: boolean;
  canProcessDirectCharge: boolean;
  currency: string;
  countryCode: string;
  isEnabled: boolean;
  minAmount: number;
  maxAmount: number;
}

export interface ChapaMethodDiagnostics {
  enabledMethods: string[];
  matchingMethods: ChapaAvailablePaymentMethod[];
  excludedMethods: string[];
  exclusionReasons: Array<{ method: string; reasons: string[] }>;
}

const V2_BASE_URL = 'https://api.chapa.global/v2';
const SENSITIVE_FIELD = /authorization|token|secret|password|email|phone|customer|first.?name|last.?name|address|private.?key/i;

function safeDiagnosticValue(value: unknown, field = ''): unknown {
  if (SENSITIVE_FIELD.test(field)) return '[REDACTED]';
  if (typeof value === 'string') {
    return value
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/\+?\d[\d\s().-]{7,}\d/g, '[REDACTED_PHONE]')
      .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_JWT]')
      .replace(/\b(?:CHAPA|CHASECK)_[A-Z0-9_-]+\b/gi, '[REDACTED_KEY]')
      .slice(0, 2000);
  }
  if (Array.isArray(value)) return value.map((item) => safeDiagnosticValue(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        safeDiagnosticValue(item, key),
      ]),
    );
  }
  return value;
}

@Injectable()
export class ChapaProvider implements IPaymentProvider {
  readonly name = 'CHAPA';
  readonly isEnabled: boolean;
  private readonly http: AxiosInstance;
  private readonly secretKey: string;
  private readonly logger = new Logger(ChapaProvider.name);

  constructor(private readonly config: ConfigService<AppConfig>) {
    const cfg = config.get('chapa', { infer: true })!;
    this.isEnabled = cfg.enabled;
    this.secretKey = cfg.secretKey ?? '';
    const configuredBase = new URL(cfg.baseUrl || V2_BASE_URL);
    if (configuredBase.origin !== 'https://api.chapa.global' || configuredBase.pathname.replace(/\/$/, '') !== '/v2') {
      throw new Error('CHAPA_BASE_URL must be https://api.chapa.global/v2 for Chapa API v2.');
    }

    this.http = axios.create({
      baseURL: V2_BASE_URL,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    });
  }

  async initPayment(input: InitPaymentInput): Promise<InitPaymentResult> {
    this.assertEnabled();
    this.assertV2Key();

    if (input.internalReference.length === 0 || input.internalReference.length > 20) {
      throw new BadRequestException('Chapa merchant_reference must contain 1 to 20 characters.');
    }
    if (input.returnUrl && !this.isValidReturnUrl(input.returnUrl)) {
      throw new BadRequestException('Chapa return_url must be a publicly reachable HTTPS URL.');
    }

    const amount = Number(input.amountMinorUnits);
    if (!Number.isSafeInteger(amount) || amount < 100) {
      throw new ServiceUnavailableException('Chapa requires a safe integer amount of at least 100 minor units.');
    }
    const [firstName, ...lastNameParts] = input.customerName.trim().split(/\s+/);
    const payload = {
      amount,
      currency: input.currency,
      merchant_reference: input.internalReference,
      customer: {
        first_name: firstName || 'ORIGIN Customer',
        last_name: lastNameParts.join(' ') || '-',
        email: input.customerEmail,
      },
      meta: { order_id: input.orderReference },
      customization: {
        title: 'ORIGIN Marketplace',
        description: input.description,
      },
    };
    if (input.returnUrl) Object.assign(payload, { return_url: input.returnUrl });
    if (input.preferredPaymentMethods?.length) {
      Object.assign(payload, { preferred_payment_methods: input.preferredPaymentMethods });
    }

    const url = `${V2_BASE_URL}/payments/hosted`;
    let returnUrlDiagnostics: { protocol: string; hostname: string; validPublicHttps: boolean } | null = null;
    if (input.returnUrl) {
      try {
        const parsed = new URL(input.returnUrl);
        returnUrlDiagnostics = {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          validPublicHttps: this.isValidReturnUrl(input.returnUrl),
        };
      } catch {
        returnUrlDiagnostics = { protocol: 'invalid', hostname: '[invalid]', validPublicHttps: false };
      }
    }
    this.logger.debug(JSON.stringify({
      method: 'POST',
      url,
      callbackUrlIncluded: Object.prototype.hasOwnProperty.call(payload, 'callback_url'),
      returnUrl: returnUrlDiagnostics,
      merchantReferenceLength: input.internalReference.length,
      merchantReferenceWithinLimit: input.internalReference.length > 0 && input.internalReference.length <= 20,
    }));
    let response;
    try {
      response = await this.http.post<ChapaInitResponse>(
        '/payments/hosted',
        payload,
        { headers: { 'Idempotency-Key': input.idempotencyKey } },
      );
    } catch (error) {
      this.logProviderError('POST', url, error);
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      throw new ServiceUnavailableException(
        `Chapa hosted checkout initialization failed${status ? ` (HTTP ${status})` : ''}.`,
        { cause: error },
      );
    }

    const checkoutUrl = response.data?.data?.checkout_url;
    if (response.data?.status?.toLowerCase() !== 'success' || !checkoutUrl || !this.isValidCheckoutUrl(checkoutUrl)) {
      this.logger.error(JSON.stringify({
        method: 'POST',
        url,
        status: response.status,
        responseBody: safeDiagnosticValue(response.data),
        errorCode: 'INVALID_CHECKOUT_RESPONSE',
      }));
      throw new ServiceUnavailableException(
        `Chapa did not return a valid checkout URL: ${response.data?.message ?? 'invalid response'}`,
      );
    }

    const referenceFromUrl = new URL(checkoutUrl).pathname.split('/').filter(Boolean).at(-1);
    return {
      checkoutUrl,
      providerReference: response.data.data?.chapa_reference ?? referenceFromUrl ?? input.internalReference,
    };
  }

  async listAvailablePaymentMethods(countryCode: string, currency: string): Promise<ChapaAvailablePaymentMethod[]> {
    return (await this.inspectPaymentMethods(countryCode, currency)).matchingMethods;
  }

  async inspectPaymentMethods(
    countryCode: string,
    currency: string,
    amountMinorUnits?: number,
  ): Promise<ChapaMethodDiagnostics> {
    this.assertEnabled();
    this.assertV2Key();
    const url = `${V2_BASE_URL}/payments/methods`;
    let response;
    try {
      response = await this.http.get<ChapaMethodsResponse>('/payments/methods');
    } catch (error) {
      this.logProviderError('GET', url, error);
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      throw new ServiceUnavailableException(
        `Chapa payment-method lookup failed${status ? ` (HTTP ${status})` : ''}.`,
        { cause: error },
      );
    }

    if (response.data?.status?.toLowerCase() !== 'success' || !Array.isArray(response.data.data)) {
      this.logger.error(JSON.stringify({
        method: 'GET', url, status: response.status,
        responseBody: safeDiagnosticValue(response.data), errorCode: 'INVALID_METHODS_RESPONSE',
      }));
      throw new ServiceUnavailableException('Chapa returned an invalid payment-method response.');
    }

    const normalizedCountry = countryCode.toUpperCase();
    const normalizedCurrency = currency.toUpperCase();
    const enabledMethods: string[] = [];
    const matchingMethods: ChapaAvailablePaymentMethod[] = [];
    const excludedMethods: string[] = [];
    const exclusionReasons: Array<{ method: string; reasons: string[] }> = [];
    for (const method of response.data.data) {
      const currencyRules = method.supported_currencies?.[normalizedCurrency];
      const countryRules = currencyRules?.countries?.[normalizedCountry];
      if (!method.name || !method.slug) continue;
      const reasons: string[] = [];
      if (method.can_process_payments !== true) reasons.push('payment_processing_disabled');
      if (!currencyRules) reasons.push('currency_not_supported');
      if (!countryRules) reasons.push('country_not_supported_for_currency');
      else if (countryRules.is_enabled !== true) reasons.push('country_currency_disabled');
      if (reasons.length === 0) {
        const available = {
        name: method.name,
        slug: method.slug,
        canProcessPayments: true,
        canProcessDirectCharge: method.can_process_direct_charge === true,
        currency: normalizedCurrency,
        countryCode: normalizedCountry,
        isEnabled: countryRules?.is_enabled === true,
        minAmount: countryRules?.min_amount ?? currencyRules?.default_min ?? 0,
        maxAmount: countryRules?.max_amount ?? currencyRules?.default_max ?? 0,
        };
        enabledMethods.push(available.slug);
        if (amountMinorUnits !== undefined && (amountMinorUnits < available.minAmount || amountMinorUnits > available.maxAmount)) {
          reasons.push('amount_outside_supported_range');
        } else {
          matchingMethods.push(available);
        }
      }
      if (reasons.length) {
        excludedMethods.push(method.slug);
        exclusionReasons.push({ method: method.slug, reasons });
      }
    }
    return { enabledMethods, matchingMethods, excludedMethods, exclusionReasons };
  }

  async verifyPayment(merchantReference: string): Promise<VerifyPaymentResult> {
    this.assertEnabled();
    this.assertV2Key();
    const encodedReference = encodeURIComponent(merchantReference);
    const url = `${V2_BASE_URL}/payments/${encodedReference}/verify`;
    let response;
    try {
      response = await this.http.get<ChapaVerifyResponse>(`/payments/${encodedReference}/verify`);
    } catch (error) {
      this.logProviderError('GET', url, error);
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      throw new ServiceUnavailableException(
        `Chapa payment verification failed${status ? ` (HTTP ${status})` : ''}.`,
        { cause: error },
      );
    }

    const data = response.data?.data;
    const amount = data?.amount;
    if (!data || !Number.isSafeInteger(Number(amount)) || !data.currency) {
      this.logger.error(JSON.stringify({
        method: 'GET',
        url,
        status: response.status,
        responseBody: safeDiagnosticValue(response.data),
        errorCode: 'INVALID_VERIFICATION_RESPONSE',
      }));
      throw new ServiceUnavailableException('Chapa returned an invalid payment verification response.');
    }

    const statusMap: Record<string, VerifyPaymentResult['status']> = {
      SUCCESS: 'SUCCEEDED',
      SUCCEEDED: 'SUCCEEDED',
      FAILED: 'FAILED',
      PENDING: 'PENDING',
      CANCELLED: 'CANCELLED',
      EXPIRED: 'EXPIRED',
      TIMEOUT: 'EXPIRED',
    };

    return {
      status: statusMap[data.status.toUpperCase()] ?? 'FAILED',
      amountMinorUnits: BigInt(Number(amount)),
      currency: data.currency,
      providerReference: data.chapa_reference ?? data.merchant_reference ?? merchantReference,
      merchantReference: data.merchant_reference,
      rawResponse: response.data,
    };
  }

  async refund(_input: RefundInput): Promise<RefundResult> {
    this.assertEnabled();
    throw new ServiceUnavailableException('Refund processing is not yet implemented. Contact support.');
  }

  private assertEnabled(): void {
    if (!this.isEnabled) {
      throw new ServiceUnavailableException(
        'Payment processing is not enabled. CHAPA_ENABLED must be set in server configuration.',
      );
    }
  }

  private assertV2Key(): void {
    if (!/^CHAPA_(TEST|LIVE)_/.test(this.secretKey)) {
      throw new ServiceUnavailableException('Chapa API v2 requires a CHAPA_TEST_ or CHAPA_LIVE_ private key.');
    }
  }

  private isValidCheckoutUrl(checkoutUrl: string): boolean {
    try {
      const parsed = new URL(checkoutUrl);
      return parsed.protocol === 'https:' && parsed.hostname === 'checkout.chapa.global';
    } catch {
      return false;
    }
  }

  private isValidReturnUrl(returnUrl: string): boolean {
    try {
      const parsed = new URL(returnUrl);
      const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password || !hostname) return false;
      if (hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) return false;
      if (isIP(hostname) === 4) {
        const octets = hostname.split('.').map(Number);
        if (octets[0] === 10 || octets[0] === 127 || octets[0] === 0 ||
          (octets[0] === 169 && octets[1] === 254) ||
          (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
          (octets[0] === 192 && octets[1] === 168)) return false;
      }
      if (isIP(hostname) === 6 && (hostname === '::1' || hostname.startsWith('fc') || hostname.startsWith('fd') || hostname.startsWith('fe80:'))) return false;
      return true;
    } catch {
      return false;
    }
  }

  private logProviderError(method: string, url: string, error: unknown): void {
    const axiosError = axios.isAxiosError(error) ? error as AxiosError : undefined;
    this.logger.error(JSON.stringify({
      method,
      url,
      status: axiosError?.response?.status ?? null,
      responseBody: safeDiagnosticValue(axiosError?.response?.data ?? null),
      errorCode: axiosError?.code ?? (error instanceof Error ? error.name : 'UNKNOWN'),
    }));
  }
}
