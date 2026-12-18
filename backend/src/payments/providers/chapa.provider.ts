/**
 * Chapa API v2 provider.
 * Reference: https://docs.chapa.global/docs/v2
 *
 * Uses hosted checkout (Chapa-hosted payment page) so ORIGIN never handles
 * raw card numbers, CVV codes or other PCI-sensitive data.
 *
 * IMPORTANT: Sandbox mode is used by default.
 * Real payments require:
 *   1. An approved Chapa merchant account for Ethiopian businesses.
 *   2. Confirmation that your currencies and settlement regions are supported.
 *   3. Setting CHAPA_ENABLED=true and REAL_PAYMENTS_ENABLED=true in production env.
 *   4. Webhook configuration in the Chapa dashboard pointing to /api/v1/webhooks/chapa.
 */
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import {
  IPaymentProvider,
  InitPaymentInput,
  InitPaymentResult,
  VerifyPaymentResult,
  RefundInput,
  RefundResult,
} from './payment-provider.interface';
import { AppConfig } from '../../config/configuration';
import { toMinorUnits, fromMinorUnits } from '../../common/utilities/money';

/** Chapa API v2 response shapes (partial — only fields we use) */
interface ChapaInitResponse {
  status: string;
  message: string;
  data: {
    checkout_url: string;
  };
}

interface ChapaVerifyResponse {
  status: string;
  message: string;
  data: {
    status: 'success' | 'failed' | 'pending';
    amount: string;
    currency: string;
    tx_ref: string;
    chapa_transaction_id?: string;
  };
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
    this.secretKey = cfg.secretKey!;

    this.http = axios.create({
      baseURL: cfg.baseUrl,
      headers: {
        Authorization: `Bearer ${this.secretKey}`,
        'Content-Type': 'application/json',
      },
      timeout: 30_000,
    });
  }

  async initPayment(input: InitPaymentInput): Promise<InitPaymentResult> {
    this.assertEnabled();

    // Convert minor units to decimal string for Chapa
    const amount = fromMinorUnits(input.amountMinorUnits, input.currency).toFixed(2);

    const payload = {
      amount,
      currency: input.currency,
      email: input.customerEmail,
      first_name: input.customerName.split(' ')[0] ?? input.customerName,
      last_name: input.customerName.split(' ').slice(1).join(' ') || '-',
      tx_ref: input.internalReference,
      return_url: input.returnUrl,
      callback_url: input.callbackUrl,
      description: input.description,
      customization: {
        title: 'ORIGIN Marketplace',
        description: input.description,
      },
    };

    const response = await this.http.post<ChapaInitResponse>(
      '/transaction/initialize',
      payload,
      { headers: { 'Idempotency-Key': input.idempotencyKey } },
    );

    if (response.data.status !== 'success') {
      throw new ServiceUnavailableException(
        `Chapa payment initialization failed: ${response.data.message}`,
      );
    }

    return {
      checkoutUrl: response.data.data.checkout_url,
    };
  }

  async verifyPayment(txRef: string): Promise<VerifyPaymentResult> {
    this.assertEnabled();

    const response = await this.http.get<ChapaVerifyResponse>(`/transaction/verify/${txRef}`);

    const data = response.data.data;

    // Map Chapa status to internal status
    const statusMap: Record<string, VerifyPaymentResult['status']> = {
      success: 'SUCCEEDED',
      failed: 'FAILED',
      pending: 'PENDING',
    };

    const amount = toMinorUnits(data.amount, data.currency);

    return {
      status: statusMap[data.status] ?? 'FAILED',
      amountMinorUnits: amount,
      currency: data.currency,
      providerReference: data.chapa_transaction_id ?? data.tx_ref,
      rawResponse: response.data,
    };
  }

  async refund(input: RefundInput): Promise<RefundResult> {
    this.assertEnabled();
    // Chapa refund API — check official docs for current endpoint
    // This is a placeholder implementation
    this.logger.warn(`Refund requested for ${input.providerReference} — verify Chapa refund endpoint`);
    throw new ServiceUnavailableException(
      'Refund processing is not yet implemented. Contact support.',
    );
  }

  private assertEnabled(): void {
    if (!this.isEnabled) {
      throw new ServiceUnavailableException(
        'Payment processing is not enabled. CHAPA_ENABLED must be set in server configuration.',
      );
    }
  }
}
