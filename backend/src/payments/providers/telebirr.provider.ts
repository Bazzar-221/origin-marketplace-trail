/**
 * Telebirr Merchant API provider.
 * Reference: https://developer.ethiotelecom.et/docs/GettingStarted
 *
 * IMPORTANT — Integration requirements:
 *   1. An approved Ethio Telecom merchant account is required.
 *   2. App ID, App Secret, RSA key pair must be obtained from Ethio Telecom developer portal.
 *   3. Set TELEBIRR_ENABLED=true only after credentials are configured and tested in sandbox.
 *   4. RSA signing and notification verification follow Ethio Telecom's documented procedure.
 *
 * This file implements the structure and interface. The concrete signing and
 * endpoint details must be verified against the official portal documentation
 * since they are subject to change. Any undocumented assumption is marked TODO.
 */
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosInstance } from 'axios';
import { createSign, createVerify } from 'crypto';
import {
  IPaymentProvider,
  InitPaymentInput,
  InitPaymentResult,
  VerifyPaymentResult,
  RefundInput,
  RefundResult,
} from './payment-provider.interface';
import { AppConfig } from '../../config/configuration';
import { fromMinorUnits } from '../../common/utilities/money';

@Injectable()
export class TelebirrProvider implements IPaymentProvider {
  readonly name = 'TELEBIRR';
  readonly isEnabled: boolean;
  private readonly logger = new Logger(TelebirrProvider.name);
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly privateKey: string;
  private readonly publicKey: string;
  private readonly shortCode: string;
  private readonly notifyUrl: string;

  constructor(private readonly config: ConfigService<AppConfig>) {
    const cfg = config.get('telebirr', { infer: true })!;
    this.isEnabled = cfg.enabled;
    this.appId = cfg.appId;
    this.appSecret = cfg.appSecret;
    this.privateKey = cfg.privateKey;
    this.publicKey = cfg.publicKey;
    this.shortCode = cfg.shortCode;
    this.notifyUrl = cfg.notifyUrl;
  }

  async initPayment(input: InitPaymentInput): Promise<InitPaymentResult> {
    this.assertEnabled();

    const amount = fromMinorUnits(input.amountMinorUnits, input.currency).toFixed(2);
    const nonce = input.idempotencyKey;
    const timestamp = Math.floor(Date.now() / 1000).toString();

    // TODO: Confirm exact payload structure from Ethio Telecom merchant docs
    const payload = {
      appId: this.appId,
      outTradeNo: input.internalReference,
      subject: input.description,
      totalAmount: amount,
      transactionType: 'PURCHASE',
      callbackUrl: input.callbackUrl,
      returnUrl: input.returnUrl,
      notifyUrl: this.notifyUrl,
      shortCode: this.shortCode,
      nonce,
      timestamp,
    };

    const signature = this.sign(JSON.stringify(payload));

    // TODO: Confirm exact Telebirr endpoint from official docs
    this.logger.warn(
      'Telebirr payment initialization — verify endpoint and payload with official docs before going live',
    );

    throw new ServiceUnavailableException(
      'Telebirr integration requires approved merchant credentials from Ethio Telecom. ' +
      'Configure TELEBIRR_* environment variables after obtaining merchant approval.',
    );
  }

  async verifyPayment(reference: string): Promise<VerifyPaymentResult> {
    this.assertEnabled();
    // TODO: Implement Telebirr transaction query per official docs
    throw new ServiceUnavailableException('Telebirr verification not yet implemented.');
  }

  async refund(_input: RefundInput): Promise<RefundResult> {
    this.assertEnabled();
    // TODO: Implement Telebirr refund per official docs
    throw new ServiceUnavailableException('Telebirr refund not yet implemented.');
  }

  /**
   * Verify an inbound notification signature from Telebirr using the
   * official RSA public key obtained from Ethio Telecom.
   * Called by TelebirrWebhookController before processing.
   */
  verifyNotificationSignature(payload: string, signature: string): boolean {
    if (!this.publicKey) return false;
    try {
      const verify = createVerify('RSA-SHA256');
      verify.update(payload, 'utf8');
      return verify.verify(this.publicKey, signature, 'base64');
    } catch {
      return false;
    }
  }

  private sign(data: string): string {
    if (!this.privateKey) throw new Error('Telebirr private key not configured.');
    const sign = createSign('RSA-SHA256');
    sign.update(data, 'utf8');
    return sign.sign(this.privateKey, 'base64');
  }

  private assertEnabled(): void {
    if (!this.isEnabled) {
      throw new ServiceUnavailableException(
        'Telebirr is not enabled. Configure TELEBIRR_* credentials and set TELEBIRR_ENABLED=true.',
      );
    }
  }
}
