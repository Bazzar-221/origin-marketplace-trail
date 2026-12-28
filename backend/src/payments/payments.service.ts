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
import { PaymentProvider, PaymentStatus, OrderStatus, UserRole } from '@prisma/client';
import { AppConfig } from '../config/configuration';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { VerificationPolicyService } from '../common/verification/verification-policy.service';
import { randomBytes } from 'node:crypto';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ordersService: OrdersService,
    private readonly chapaProvider: ChapaProvider,
    private readonly telebirrProvider: TelebirrProvider,
    private readonly config: ConfigService<AppConfig>,
    private readonly verificationPolicy: VerificationPolicyService,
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
    user: JwtPayload,
    paymentMethod?: string,
  ) {
    await this.verificationPolicy.requireEmailVerified(user.sub);
    const order = await this.prisma.order.findUnique({
      where: { id: orderId }, include: {
        buyer: { select: { userId: true, country: true } },
        address: { select: { country: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    if (order.buyer.userId !== user.sub) throw new ForbiddenException('You cannot pay for another buyer’s order.');
    if (order.status !== OrderStatus.PENDING_PAYMENT) {
      throw new BadRequestException(`Order is in status ${order.status} and cannot be paid now.`);
    }

    const normalizedProvider = providerName.toUpperCase() as PaymentProvider;
    const provider = this.resolveProvider(providerName);
    // A payment row is the durable record of this attempt. Reserving its reference
    // before the provider call makes retries reuse the same Chapa reference/key.
    let payment = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
    if (payment && (payment.orderId !== orderId || payment.provider !== normalizedProvider)) {
      throw new ConflictException('This idempotency key already belongs to another payment attempt.');
    }
    if (payment?.checkoutUrl) {
      return { checkoutUrl: payment.checkoutUrl, paymentId: payment.id };
    }

    let preferredPaymentMethods: string[] | undefined;
    if (normalizedProvider === PaymentProvider.CHAPA) {
      if (!paymentMethod) throw new BadRequestException('Select an enabled Chapa payment method.');
      // Chapa availability follows the buyer's payment country. The delivery address
      // remains independent and is used for shipping and fulfillment only.
      const countryCode = this.toCountryCode(order.buyer.country);
      const availableMethods = await this.chapaProvider.listAvailablePaymentMethods(countryCode, order.currency);
      if (!availableMethods.some((method) =>
        method.slug === paymentMethod &&
        Number(order.totalMinorUnits) >= method.minAmount &&
        Number(order.totalMinorUnits) <= method.maxAmount,
      )) {
        throw new BadRequestException('The selected Chapa payment method is not enabled for this country and currency.');
      }
      preferredPaymentMethods = [paymentMethod];
    }

    if (!payment) {
      const internalReference = normalizedProvider === PaymentProvider.CHAPA
        ? `OR${randomBytes(9).toString('hex').toUpperCase()}`
        : generateReference('TXN');
      try {
        payment = await this.prisma.payment.create({
          data: {
            orderId,
            provider: normalizedProvider,
            internalReference,
            idempotencyKey,
            status: PaymentStatus.CREATED,
            currency: order.currency,
            amountMinorUnits: order.totalMinorUnits,
          },
        });
      } catch (error) {
        const code = error && typeof error === 'object' && 'code' in error
          ? (error as { code?: unknown }).code
          : undefined;
        if (code !== 'P2002') throw error;
        payment = await this.prisma.payment.findUnique({ where: { idempotencyKey } });
        if (!payment || payment.orderId !== orderId || payment.provider !== normalizedProvider) throw error;
        if (payment.checkoutUrl) return { checkoutUrl: payment.checkoutUrl, paymentId: payment.id };
      }
    }

    const frontendUrl = this.config.get('frontendUrl', { infer: true });
    const chapaReturnBase = this.config.get('chapa.returnUrl', { infer: true });

    assertPositiveAmount(order.totalMinorUnits, 'Order total');

    const result = await provider.initPayment({
      internalReference: payment.internalReference,
      orderReference: orderId,
      idempotencyKey,
      amountMinorUnits: order.totalMinorUnits,
      currency: order.currency,
      customerEmail,
      customerName,
      returnUrl: normalizedProvider === PaymentProvider.CHAPA
        ? this.buildChapaReturnUrl(chapaReturnBase, frontendUrl, orderId, payment.id)
        : returnUrl || (frontendUrl?.startsWith('https://') ? `${frontendUrl.replace(/\/$/, '')}/orders/${orderId}` : undefined),
      ...(preferredPaymentMethods ? { preferredPaymentMethods } : {}),
      ...(normalizedProvider === PaymentProvider.TELEBIRR
        ? { callbackUrl: `${this.config.get('frontendUrl', { infer: true })?.replace(/\/$/, '')}/api/v1/webhooks/telebirr` }
        : {}),
      description: `ORIGIN Order ${orderId}`,
    });

    payment = await this.prisma.payment.update({
      where: { id: payment.id },
      data: {
        status: PaymentStatus.PENDING,
        providerReference: result.providerReference,
        checkoutUrl: result.checkoutUrl,
      },
    });

    return { checkoutUrl: result.checkoutUrl, paymentId: payment.id };
  }

  async getAvailableChapaPaymentMethods(country: string, currency: string, amountMinorUnits?: number, shippingCountry?: string) {
    const countryCode = this.toCountryCode(country);
    const normalizedCurrency = currency.trim().toUpperCase();
    const diagnostics = await this.chapaProvider.inspectPaymentMethods(countryCode, normalizedCurrency, amountMinorUnits);
    if (this.config.get('nodeEnv', { infer: true }) === 'development') {
      this.logger.debug(JSON.stringify({
        shippingCountry: shippingCountry ? this.toCountryCode(shippingCountry) : null,
        paymentCountry: countryCode,
        orderCurrency: normalizedCurrency,
        enabledMethods: diagnostics.enabledMethods,
        matchingMethods: diagnostics.matchingMethods.map(({ slug }) => slug),
        excludedMethods: diagnostics.excludedMethods,
        exclusionReasons: diagnostics.exclusionReasons,
      }));
    }
    return diagnostics.matchingMethods;
  }

  private toCountryCode(value: string): string {
    const country = value.trim();
    if (/^[A-Za-z]{2}$/.test(country)) return country.toUpperCase();
    const codes: Record<string, string> = {
      ethiopia: 'ET', uganda: 'UG', djibouti: 'DJ', canada: 'CA',
      'united states': 'US', 'united states of america': 'US',
      'united kingdom': 'GB', uk: 'GB', britain: 'GB', germany: 'DE', france: 'FR',
      'united arab emirates': 'AE', uae: 'AE', kenya: 'KE', 'south africa': 'ZA',
      australia: 'AU', netherlands: 'NL', italy: 'IT', spain: 'ES', sweden: 'SE',
      norway: 'NO', switzerland: 'CH', japan: 'JP', china: 'CN', india: 'IN',
      rwanda: 'RW', tanzania: 'TZ', 'south sudan': 'SS', sudan: 'SD', somalia: 'SO',
      nigeria: 'NG', ghana: 'GH', egypt: 'EG', 'saudi arabia': 'SA', turkey: 'TR',
      brazil: 'BR', mexico: 'MX',
    };
    const code = codes[country.toLowerCase()];
    if (!code) throw new BadRequestException('A supported two-letter payment country code is required.');
    return code;
  }

  private buildChapaReturnUrl(
    configuredBase: string | undefined,
    frontendUrl: string | undefined,
    orderId: string,
    paymentId: string,
  ): string | undefined {
    const base = configuredBase || (frontendUrl?.startsWith('https://')
      ? `${frontendUrl.replace(/\/$/, '')}/orders/${encodeURIComponent(orderId)}`
      : undefined);
    if (!base) return undefined;

    const destination = new URL(base);
    destination.searchParams.set('orderId', orderId);
    destination.searchParams.set('paymentId', paymentId);
    return destination.toString();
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

    const referenceMismatch = payment.provider === PaymentProvider.CHAPA &&
      result.merchantReference !== payment.internalReference;
    if (referenceMismatch) {
      this.logger.error(`Payment ${paymentId} merchant reference mismatch.`);
      await this.prisma.paymentEvent.create({
        data: {
          paymentId,
          eventType: 'verification.reference_mismatch',
          rawPayload: {
            expected: payment.internalReference,
            received: result.merchantReference ?? null,
          },
          error: 'Merchant reference mismatch',
        },
      });
      return { verified: false, status: PaymentStatus.FAILED };
    }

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

    const update = await this.prisma.payment.updateMany({
      where: { id: paymentId, status: payment.status },
      data: {
        status: internalStatus,
        providerReference: result.providerReference,
        verifiedAt: internalStatus === PaymentStatus.SUCCEEDED ? new Date() : undefined,
        failedAt: internalStatus === PaymentStatus.FAILED || internalStatus === PaymentStatus.EXPIRED ? new Date() : undefined,
      },
    });

    if (update.count === 0) {
      const current = await this.prisma.payment.findUnique({ where: { id: paymentId } });
      return {
        verified: current?.status === PaymentStatus.SUCCEEDED,
        status: current?.status ?? PaymentStatus.PENDING,
      };
    }

    if (internalStatus === PaymentStatus.SUCCEEDED) {
      await this.ordersService.markPaid(payment.orderId);
    }

    return { verified: internalStatus === PaymentStatus.SUCCEEDED, status: internalStatus };
  }

  async getPaymentForUser(paymentId: string, user: JwtPayload) {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: { include: { buyer: { select: { userId: true } }, sellerOrders: { include: { sellerProfile: { select: { userId: true } } } } } } },
    });
    if (!payment) throw new NotFoundException('Payment record not found.');
    const admin = ["SUPER_ADMIN", "PLATFORM_ADMIN", "FINANCE_ADMIN"].includes(user.role);
    const buyer = payment.order.buyer.userId === user.sub;
    const seller = payment.order.sellerOrders.some((sellerOrder) => sellerOrder.sellerProfile.userId === user.sub);
    if (!admin && !buyer && !seller) throw new ForbiddenException('You cannot access this payment.');
    const { order: _order, ...safePayment } = payment;
    return safePayment;
  }

  async verifyPaymentForUser(paymentId: string, user: JwtPayload) {
    await this.verificationPolicy.requireEmailVerified(user.sub);
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: { include: { buyer: { select: { userId: true } } } } },
    });
    if (!payment) throw new NotFoundException('Payment record not found.');
    const admin = ([UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.FINANCE_MANAGER] as UserRole[])
      .includes(user.role);
    if (!admin && payment.order.buyer.userId !== user.sub) {
      throw new ForbiddenException('You cannot verify another buyer’s payment.');
    }
    return this.verifyPayment(paymentId);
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
    const internalRef = (
      eventData['merchant_reference'] ?? eventData['tx_ref'] ?? eventData['outTradeNo']
    ) as string;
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

    if (provider === 'CHAPA') {
      const chapaReference = eventData['chapa_reference'];
      const eventAmount = Number(eventData['amount']);
      const mode = eventData['mode'];
      const secretKey = this.config.get('chapa.secretKey', { infer: true }) ?? '';
      const expectedMode = secretKey.startsWith('CHAPA_LIVE_') ? 'live' : 'test';
      const referenceMatches = typeof chapaReference === 'string' &&
        !!payment.providerReference && chapaReference === payment.providerReference;
      const eventMatches = eventData['webhook_type'] === 'payment' &&
        eventData['event'] === 'payment.success' && eventData['status'] === 'success' &&
        eventData['merchant_reference'] === payment.internalReference &&
        referenceMatches && Number.isSafeInteger(eventAmount) &&
        BigInt(eventAmount) === payment.amountMinorUnits &&
        eventData['currency'] === payment.currency && mode === expectedMode;
      if (!eventMatches) {
        this.logger.warn(`Rejected Chapa webhook with mismatched payment details for payment ${payment.id}.`);
        return;
      }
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
        rawPayload: provider === 'CHAPA' ? {
          webhook_type: eventData['webhook_type'], event: eventData['event'], status: eventData['status'],
          mode: eventData['mode'], merchant_reference: eventData['merchant_reference'],
          chapa_reference: eventData['chapa_reference'], amount: eventData['amount'], currency: eventData['currency'],
        } : eventData as object,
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
      case 'EXPIRED': return PaymentStatus.EXPIRED;
      case 'PENDING': default: return PaymentStatus.PENDING;
    }
  }
}
