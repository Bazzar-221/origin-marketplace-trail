import {
  Injectable, Logger, NotFoundException, BadRequestException,
  ConflictException, ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../database/prisma.service';
import { OrdersService } from '../orders/orders.service';
import { ChapaProvider } from './providers/chapa.provider';
import { TelebirrProvider } from './providers/telebirr.provider';
import { IPaymentProvider } from './providers/payment-provider.interface';
import { generateReference } from '../common/utilities/crypto';
import { assertPositiveAmount } from '../common/utilities/money';
import { PaymentProvider, PaymentStatus, OrderStatus } from '@prisma/client';
import { AppConfig } from '../config/configuration';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly chapaProvider: ChapaProvider,
    private readonly telebirrProvider: TelebirrProvider,
    private readonly config: ConfigService<AppConfig>,
  ) {}

  /**
   * Initialise a hosted checkout session.
   * Never accepts price from the frontend — recalculates from the confirmed order.
   */
  async initCheckout(
    orderId: string,
    providerName: string,
    customerEmail: string,
    customerName: string,
    returnUrl: string,
    idempotencyKey: string,
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestException(`Order is in status ${order.status} and cannot be paid now.`);
    }

    // Check for existing payment with this idempotency key
    const existing = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      return { checkoutUrl: existing.checkoutUrl, paymentId: existing.id };
    }

    const internalReference = generateReference('TXN');
    const provider = this.resolveProvider(providerName);
    const frontendUrl = this.config.get('frontendUrl', { infer: true });

    assertPositiveAmount(order.totalMinorUnits, 'Order total');

    const result = await provider.initPayment({
      internalReference,
      idempotencyKey,
      amountMinorUnits: order.totalMinorUnits,
      currency: order.currency,
      customerEmail,
      customerName,
      returnUrl: returnUrl || `${frontendUrl}/orders/${orderId}?payment=success`,
      callbackUrl: `${this.config.get('frontendUrl', { infer: true })?.replace(/\/$/, '')}/api/v1/webhooks/${providerName.toLowerCase()}`,
      description: `ORIGIN Order ${orderId}`,
    });

    const payment = await this.prisma.payment.create({
      data: {
        orderId,
        provider: providerName.toUpperCase() as PaymentProvider,
        internalReference,
        idempotencyKey,
        status: PaymentStatus.PENDING,
        currency: order.currency,
        amountMinorUnits: order.totalMinorUnits,
        checkoutUrl: result.checkoutUrl,
      },
    });

    return { checkoutUrl: result.checkoutUrl, paymentId: payment.id };
  }

  /**
   * Server-side payment verification.
   * NEVER trusts a redirect, query string, or frontend signal.
   * Always queries the provider directly for authoritative status.
   */
  async verifyPayment(paymentId: string): Promise<{ verified: boolean; status: PaymentStatus }> {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment record not found.');

    if (payment.status === PaymentStatus.SUCCEEDED) {
      return { verified: true, status: PaymentStatus.SUCCEEDED };
    }

    const provider = this.resolveProvider(payment.provider);
    const result = await provider.verifyPayment(payment.internalReference);

    // Validate that amount and currency match what we expect
    if (result.amountMinorUnits !== payment.amountMinorUnits || result.currency !== payment.currency) {
      this.logger.error(
        `Payment ${paymentId} amount mismatch: expected ${payment.amountMinorUnits} ${payment.currency}, ` +
        `got ${result.amountMinorUnits} ${result.currency}`,
      );
      await this.prisma.paymentEvent.create({
        data: {
          paymentId,
          eventType: 'verification.amount_mismatch',
          rawPayload: { expected: payment.amountMinorUnits.toString(), received: result.amountMinorUnits.toString() },
          error: 'Amount or currency mismatch',
        },
      });
      return { verified: false, status: PaymentStatus.FAILED };
    }

    const internalStatus = this.mapProviderStatus(result.status);

    await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: internalStatus,
        providerReference: result.providerReference,
        verifiedAt: internalStatus === PaymentStatus.SUCCEEDED ? new Date() : undefined,
        failedAt: internalStatus === PaymentStatus.FAILED ? new Date() : undefined,
      },
    });

    if (internalStatus === PaymentStatus.SUCCEEDED) {
      await this.ordersService.markPaid(payment.orderId);
    }

    return { verified: internalStatus === PaymentStatus.SUCCEEDED, status: internalStatus };
  }

  /**
   * Process a webhook event from Chapa.
   * Called ONLY after signature verification by ChapaWebhookController.
   * Idempotent — safe to call multiple times with the same event.
   */
  async processWebhookEvent(
    rawBody: Buffer,
    provider: 'CHAPA' | 'TELEBIRR',
    eventData: Record<string, unknown>,
  ): Promise<void> {
    const internalRef = (eventData['tx_ref'] ?? eventData['outTradeNo']) as string;
    if (!internalRef) {
      this.logger.warn(`Webhook missing transaction reference from ${provider}`);
      return;
    }

    const payment = await this.prisma.payment.findUnique({
      where: { internalReference: internalRef },
    });
    if (!payment) {
      this.logger.warn(`Webhook received for unknown reference: ${internalRef}`);
      return;
    }

    // Idempotency: check if already processed
    const alreadyProcessed = await this.prisma.paymentEvent.findFirst({
      where: { paymentId: payment.id, eventType: `webhook.${provider.toLowerCase()}.received`, processed: true },
    });
    if (alreadyProcessed) {
      this.logger.log(`Duplicate webhook ignored for payment ${payment.id}`);
      return;
    }

    const event = await this.prisma.paymentEvent.create({
      data: {
        paymentId: payment.id,
        eventType: `webhook.${provider.toLowerCase()}.received`,
        rawPayload: eventData as object,
      },
    });

    // Always independently verify with the provider — never trust webhook status alone
    try {
      await this.verifyPayment(payment.id);
      await this.prisma.paymentEvent.update({
        where: { id: event.id },
        data: { processed: true, processedAt: new Date() },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.error(`Webhook processing failed for payment ${payment.id}: ${message}`);
      await this.prisma.paymentEvent.update({
        where: { id: event.id },
        data: { error: message },
      });
    }
  }

  private resolveProvider(name: string | PaymentProvider): IPaymentProvider {
    switch (name.toString().toUpperCase()) {
      case 'CHAPA': return this.chapaProvider;
      case 'TELEBIRR': return this.telebirrProvider;
      default: throw new BadRequestException(`Unsupported payment provider: ${name}`);
    }
  }

  private mapProviderStatus(status: string): PaymentStatus {
    switch (status) {
      case 'SUCCEEDED': return PaymentStatus.SUCCEEDED;
      case 'FAILED': return PaymentStatus.FAILED;
      case 'CANCELLED': return PaymentStatus.CANCELLED;
      case 'PENDING': default: return PaymentStatus.PENDING;
    }
  }
}
