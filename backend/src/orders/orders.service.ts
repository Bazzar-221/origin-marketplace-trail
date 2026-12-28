import {
  Injectable, NotFoundException, BadRequestException, ServiceUnavailableException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import {
  calculateCommission, calculateSupplierEarnings, toMinorUnits,
} from '../common/utilities/money';
import { OrderStatus, UserRole, LedgerEntryType } from '@prisma/client';
import { VerificationPolicyService } from '../common/verification/verification-policy.service';
import { EmailService } from '../email/email.service';
import { CurrencyService } from '../currency/currency.service';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../config/configuration';
import { convertMinorUnits, fromMinorUnits } from '../common/utilities/money';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

interface CheckoutQuotePayload {
  id: string;
  userId: string;
  buyerProfileId: string;
  addressId: string | null;
  currency: 'USD' | 'ETB';
  cartHash: string;
  originalSubtotalMinorUnits: string;
  transactionSubtotalMinorUnits: string;
  exchangeRate: string | null;
  exchangeRateTimestamp: string | null;
  expiresAt: number;
}

/** Valid order status transitions */
const ALLOWED_TRANSITIONS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  PENDING_PAYMENT: [OrderStatus.PAID, OrderStatus.CANCELLED],
  PAID: [OrderStatus.PROCESSING],
  PROCESSING: [OrderStatus.READY_FOR_SHIPMENT, OrderStatus.CANCELLED],
  READY_FOR_SHIPMENT: [OrderStatus.SHIPPED],
  SHIPPED: [OrderStatus.DELIVERED],
  DELIVERED: [OrderStatus.REFUND_PENDING],
  REFUND_PENDING: [OrderStatus.REFUNDED],
};

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryService: InventoryService,
    private readonly verificationPolicy: VerificationPolicyService,
    private readonly emailService: EmailService,
    private readonly currencyService: CurrencyService,
    private readonly config: ConfigService<AppConfig>,
  ) {}

  async createCheckoutQuote(user: JwtPayload, currency: string, addressId?: string) {
    await this.verificationPolicy.requireEmailVerified(user.sub);
    const normalizedCurrency = currency.toUpperCase();
    if (normalizedCurrency !== 'USD' && normalizedCurrency !== 'ETB') {
      throw new BadRequestException('Checkout currency must be USD or ETB.');
    }
    if (normalizedCurrency === 'ETB') {
      try {
        await this.prisma.order.findFirst({ select: { exchangeRate: true } });
      } catch {
        throw new ServiceUnavailableException('ETB checkout is temporarily unavailable while the order currency snapshot migration is pending.');
      }
    }
    const buyer = await this.getBuyerProfileForPurchasing(user);
    if (addressId) {
      const address = await this.prisma.userAddress.findFirst({ where: { id: addressId, buyerProfileId: buyer.id } });
      if (!address) throw new NotFoundException('Address not found.');
    }
    const cart = await this.prisma.cart.findFirst({
      where: { buyerProfileId: buyer.id },
      include: { items: { include: { product: { select: { id: true, wholesalePriceMinorUnits: true, priceCurrency: true } } } } },
    });
    if (!cart || cart.items.length === 0) throw new BadRequestException('Cart is empty.');
    if (cart.items.some((item) => item.product.priceCurrency !== 'USD')) {
      throw new BadRequestException('The catalog contains an unsupported checkout currency.');
    }

    const originalSubtotalMinorUnits = cart.items.reduce(
      (sum, item) => sum + item.product.wholesalePriceMinorUnits * BigInt(item.quantity), 0n,
    );
    const rate = normalizedCurrency === 'ETB' ? await this.currencyService.getRate('USD', 'ETB', true) : null;
    const transactionSubtotalMinorUnits = normalizedCurrency === 'USD'
      ? originalSubtotalMinorUnits
      : cart.items.reduce((sum, item) => sum + convertMinorUnits(
        item.product.wholesalePriceMinorUnits, 'USD', 'ETB', rate!.exchangeRate,
      ) * BigInt(item.quantity), 0n);
    const payload: CheckoutQuotePayload = {
      id: randomUUID(),
      userId: user.sub,
      buyerProfileId: buyer.id,
      addressId: addressId ?? null,
      currency: normalizedCurrency,
      cartHash: this.cartFingerprint(cart.items),
      originalSubtotalMinorUnits: originalSubtotalMinorUnits.toString(),
      transactionSubtotalMinorUnits: transactionSubtotalMinorUnits.toString(),
      exchangeRate: rate ? String(rate.exchangeRate) : null,
      exchangeRateTimestamp: rate?.lastUpdated ?? null,
      expiresAt: Date.now() + 10 * 60 * 1000,
    };
    const quoteToken = this.signQuote(payload);
    return {
      quoteToken,
      currency: payload.currency,
      originalCurrency: 'USD',
      transactionCurrency: payload.currency,
      originalSubtotal: fromMinorUnits(originalSubtotalMinorUnits, 'USD').toFixed(2),
      convertedSubtotal: fromMinorUnits(transactionSubtotalMinorUnits, payload.currency).toFixed(2),
      shippingAmount: '0.00',
      discountAmount: '0.00',
      taxAmount: '0.00',
      finalAmount: fromMinorUnits(transactionSubtotalMinorUnits, payload.currency).toFixed(2),
      finalAmountMinorUnits: transactionSubtotalMinorUnits.toString(),
      exchangeRate: rate?.exchangeRate ?? null,
      exchangeRateProvider: rate ? rate.source : null,
      exchangeRateTimestamp: rate?.lastUpdated ?? null,
      expiresAt: new Date(payload.expiresAt).toISOString(),
    };
  }

  /**
   * Create an order from the buyer's cart.
   * - Backend recalculates all prices from DB (never trusts frontend totals)
   * - Splits into per-supplier SellerOrders
   * - Records price snapshots on each OrderItem
   */
  async createFromCart(user: JwtPayload, addressId?: string, currency = 'USD', quoteToken?: string) {
    await this.verificationPolicy.requireEmailVerified(user.sub);
    const buyer = await this.getBuyerProfileForPurchasing(user);
    const normalizedCurrency = currency.toUpperCase();
    if (normalizedCurrency !== 'USD' && normalizedCurrency !== 'ETB') {
      throw new BadRequestException('Checkout currency must be USD or ETB.');
    }
    const quote = quoteToken ? this.verifyQuote(quoteToken) : undefined;
    if (normalizedCurrency === 'ETB' && !quote) {
      throw new BadRequestException('A valid server-generated ETB checkout quote is required.');
    }
    if (quote && (quote.userId !== user.sub || quote.buyerProfileId !== buyer.id || quote.currency !== normalizedCurrency || quote.addressId !== (addressId ?? null))) {
      throw new BadRequestException('The checkout quote does not match this customer, currency, or delivery address. Refresh checkout and try again.');
    }
    if (quote) {
      const existingOrder = await this.prisma.order.findUnique({ where: { checkoutQuoteId: quote.id } });
      if (existingOrder) return this.findOne(existingOrder.id, user);
    }

    const cart = await this.prisma.cart.findFirst({
      where: { buyerProfileId: buyer.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                seller: true,
                inventory: true,
              },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new BadRequestException('Cart is empty.');
    }
    if (quote && quote.cartHash !== this.cartFingerprint(cart.items)) {
      throw new BadRequestException('Your cart changed after the quote was issued. Refresh the quote before placing the order.');
    }

    // Validate address if provided
    if (addressId) {
      const addr = await this.prisma.userAddress.findFirst({
        where: { id: addressId, buyerProfileId: buyer.id },
      });
      if (!addr) throw new NotFoundException('Address not found.');
    }

    // Group items by supplier
    const bySupplier = new Map<string, typeof cart.items>();
    for (const item of cart.items) {
      const suppId = item.product.sellerProfileId;
      if (!bySupplier.has(suppId)) bySupplier.set(suppId, []);
      bySupplier.get(suppId)!.push(item);
    }

    const transactionLineAmounts = new Map<string, bigint>();
    let transactionOrderTotal = 0n;
    for (const item of cart.items) {
      const originalLine = item.product.wholesalePriceMinorUnits * BigInt(item.quantity);
      const transactionLine = normalizedCurrency === 'ETB'
        ? convertMinorUnits(item.product.wholesalePriceMinorUnits, 'USD', 'ETB', quote!.exchangeRate!) * BigInt(item.quantity)
        : originalLine;
      transactionLineAmounts.set(item.id, transactionLine);
      transactionOrderTotal += transactionLine;
    }
    const originalOrderTotal = cart.items.reduce(
      (sum, item) => sum + item.product.wholesalePriceMinorUnits * BigInt(item.quantity), 0n,
    );
    if (quote && (quote.originalSubtotalMinorUnits !== originalOrderTotal.toString() || quote.transactionSubtotalMinorUnits !== transactionOrderTotal.toString())) {
      throw new BadRequestException('The checkout quote totals no longer match your cart. Refresh checkout and try again.');
    }

    const orderId = await this.prisma.$transaction(async (tx) => {
      let orderTotal = 0n;
      const sellerOrdersData: Array<{
        supplierId: string;
        items: typeof cart.items;
        subtotal: bigint;
        commission: bigint;
        earnings: bigint;
        commissionBps: number;
      }> = [];

      // Validate stock and compute totals
      for (const [suppId, items] of bySupplier) {
        const supplier = items[0].product.seller;
        let subtotal = 0n;

        for (const item of items) {
          const product = item.product;
          if (!supplier.isActive || supplier.verificationStatus !== 'APPROVED') {
            throw new BadRequestException(`Seller for "${product.name}" is not approved to receive orders.`);
          }
          if (product.status !== 'ACTIVE') {
            throw new BadRequestException(`Product "${product.name}" is not available.`);
          }
          if (item.quantity < product.moq) {
            throw new BadRequestException(
              `Order for "${product.name}" does not meet minimum order quantity of ${product.moq}.`,
            );
          }
          const avail = (product.inventory?.quantityOnHand ?? 0) - (product.inventory?.quantityReserved ?? 0);
          if (avail < item.quantity) {
            throw new BadRequestException(
              `Insufficient stock for "${product.name}": ${avail} available.`,
            );
          }
          // Use DB price — never frontend price
          const lineTotal = product.wholesalePriceMinorUnits * BigInt(item.quantity);
          subtotal += lineTotal;
        }

        const commissionBps = supplier.commissionRateBps;
        const commission = calculateCommission(subtotal, commissionBps);
        const earnings = calculateSupplierEarnings(subtotal, commission);

        sellerOrdersData.push({ supplierId: suppId, items, subtotal, commission, earnings, commissionBps });
        orderTotal += subtotal;
      }

      // Create parent order
      const order = await tx.order.create({
        data: {
          checkoutQuoteId: quote?.id,
          buyerProfileId: buyer.id,
          addressId: addressId ?? undefined,
          currency: normalizedCurrency,
          originalCurrency: 'USD',
          transactionCurrency: normalizedCurrency,
          originalSubtotal: fromMinorUnits(orderTotal, 'USD').toFixed(2),
          convertedSubtotal: fromMinorUnits(transactionOrderTotal, normalizedCurrency).toFixed(2),
          exchangeRate: quote?.exchangeRate ?? undefined,
          exchangeRateProvider: quote?.exchangeRate ? 'ExchangeRate-API' : undefined,
          exchangeRateTimestamp: quote?.exchangeRateTimestamp ? new Date(quote.exchangeRateTimestamp) : undefined,
          shippingAmount: '0.00',
          discountAmount: '0.00',
          taxAmount: '0.00',
          finalAmount: fromMinorUnits(transactionOrderTotal, normalizedCurrency).toFixed(2),
          subtotalMinorUnits: transactionOrderTotal,
          totalMinorUnits: transactionOrderTotal,
          status: OrderStatus.PENDING_PAYMENT,
        },
      });

      // Create per-supplier orders and items
      for (const sd of sellerOrdersData) {
        const sellerOrder = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            sellerProfileId: sd.supplierId,
            currency: 'USD',
            subtotalMinorUnits: sd.subtotal,
            totalMinorUnits: sd.subtotal,
            commissionBps: sd.commissionBps,
            commissionMinorUnits: sd.commission,
            sellerEarningsMinorUnits: sd.earnings,
            status: OrderStatus.PENDING_PAYMENT,
          },
        });

        for (const item of sd.items) {
          const p = item.product;
          await tx.orderItem.create({
            data: {
              sellerOrderId: sellerOrder.id,
              productId: p.id,
              productNameSnapshot: p.name,
              sellerNameSnapshot: p.seller.businessName,
              unitPriceMinorUnits: p.wholesalePriceMinorUnits,
              currency: p.priceCurrency,
              originalCurrency: p.priceCurrency,
              transactionCurrency: normalizedCurrency,
              originalUnitPrice: fromMinorUnits(p.wholesalePriceMinorUnits, p.priceCurrency).toFixed(2),
              transactionUnitPrice: fromMinorUnits(
                normalizedCurrency === 'ETB'
                  ? convertMinorUnits(p.wholesalePriceMinorUnits, 'USD', 'ETB', quote!.exchangeRate!)
                  : p.wholesalePriceMinorUnits,
                normalizedCurrency,
              ).toFixed(2),
              originalSubtotal: fromMinorUnits(p.wholesalePriceMinorUnits * BigInt(item.quantity), p.priceCurrency).toFixed(2),
              transactionSubtotal: fromMinorUnits(transactionLineAmounts.get(item.id)!, normalizedCurrency).toFixed(2),
              quantity: item.quantity,
              moqSnapshot: p.moq,
              subtotalMinorUnits: p.wholesalePriceMinorUnits * BigInt(item.quantity),
            },
          });

          // Reserve inventory
          await this.inventoryService.reserveStock(p.id, item.quantity, item.id, 60);
        }

        // Create ledger account for supplier if not exists
        await tx.sellerLedgerAccount.upsert({
          where: { sellerProfileId: sd.supplierId },
          create: { sellerProfileId: sd.supplierId, currency: 'USD' },
          update: {},
        });
      }

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return order.id;
    });
    const order = await this.findOne(orderId, user);
    let orderConfirmationSent = false;
    try {
      await this.emailService.sendOrderConfirmation(user.email, order.id, order.status);
      orderConfirmationSent = true;
    } catch {
      // The order is already committed. Report notification acceptance separately.
    }
    return { ...order, emailDelivery: { orderConfirmationSent } };
  }

  private cartFingerprint(items: Array<{ id: string; quantity: number; product: { id: string; wholesalePriceMinorUnits: bigint } }>) {
    const canonical = items
      .map((item) => `${item.id}:${item.product.id}:${item.quantity}:${item.product.wholesalePriceMinorUnits}`)
      .sort()
      .join('|');
    return createHash('sha256').update(canonical).digest('hex');
  }

  private signQuote(payload: CheckoutQuotePayload): string {
    const secret = this.config.get('jwt.accessSecret', { infer: true });
    if (!secret) throw new BadRequestException('Checkout quote signing is not configured.');
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${signature}`;
  }

  private verifyQuote(token: string): CheckoutQuotePayload {
    const [encoded, signature, extra] = token.split('.');
    const secret = this.config.get('jwt.accessSecret', { infer: true });
    if (!encoded || !signature || extra || !secret) throw new BadRequestException('Invalid checkout quote.');
    const expected = createHmac('sha256', secret).update(encoded).digest();
    let received: Buffer;
    try { received = Buffer.from(signature, 'base64url'); } catch { throw new BadRequestException('Invalid checkout quote.'); }
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new BadRequestException('Invalid checkout quote.');
    let payload: CheckoutQuotePayload;
    try { payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')); } catch { throw new BadRequestException('Invalid checkout quote.'); }
    if (!payload.id || !payload.userId || !payload.buyerProfileId || payload.expiresAt <= Date.now()) {
      throw new BadRequestException('The checkout quote has expired. Refresh checkout and try again.');
    }
    return payload;
  }

  /** Sellers (including artisan sellers) can also purchase through their buyer cart. */
  private async getBuyerProfileForPurchasing(user: JwtPayload) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
    if (buyer) return buyer;
    if (user.role === UserRole.SELLER) {
      const seller = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
      if (seller) {
        const data = {
          userId: user.sub,
          displayName: seller.displayName ?? seller.businessName,
          phone: seller.phone,
          country: seller.country,
        };
        try {
          return await this.prisma.buyerProfile.upsert({
            where: { userId: user.sub }, create: data, update: {},
          });
        } catch (error) {
          const code = error && typeof error === 'object' && 'code' in error
            ? (error as { code?: unknown }).code
            : undefined;
          if (code === 'P2002') {
            const concurrentBuyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
            if (concurrentBuyer) return concurrentBuyer;
          }
          throw error;
        }
      }
    }
    throw new ForbiddenException('Buyer profile not found.');
  }

  async findOne(id: string, user: JwtPayload) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        sellerOrders: {
          include: {
            items: true,
            sellerProfile: { select: { businessName: true, country: true } },
          },
        },
        address: true,
      },
    });

    if (!order) throw new NotFoundException('Order not found.');

    if (user.role === UserRole.BUYER) {
      const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
      if (order.buyerProfileId !== buyer?.id) {
        throw new ForbiddenException('You do not have access to this order.');
      }
    } else if (user.role === UserRole.SELLER) {
      const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
      const supplier = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
      const hasOrder = order.sellerOrders.some((so) => so.sellerProfileId === supplier?.id);
      if (order.buyerProfileId !== buyer?.id && !hasOrder) {
        throw new ForbiddenException('You do not have access to this order.');
      }
    }

    return order;
  }

  async findMyOrders(user: JwtPayload, page = 1, limit = 20) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
    if (!buyer) throw new ForbiddenException('Buyer profile not found.');

    const skip = (page - 1) * limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where: { buyerProfileId: buyer.id },
        skip, take: limit,
        orderBy: { placedAt: 'desc' },
        include: {
          sellerOrders: {
            include: { items: { take: 2 }, sellerProfile: { select: { businessName: true } } },
          },
        },
      }),
      this.prisma.order.count({ where: { buyerProfileId: buyer.id } }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async cancel(id: string, user: JwtPayload, reason?: string) {
    const order = await this.findOne(id, user);

    const allowed = ALLOWED_TRANSITIONS[order.status];
    if (!allowed?.includes(OrderStatus.CANCELLED)) {
      throw new BadRequestException(`Order in status ${order.status} cannot be cancelled.`);
    }

    return this.prisma.order.update({
      where: { id },
      data: {
        status: OrderStatus.CANCELLED,
        cancelledAt: new Date(),
        cancelReason: reason,
        sellerOrders: { updateMany: { where: {}, data: { status: OrderStatus.CANCELLED } } },
      },
    });
  }

  /** Called by payment service after verified payment. */
  async markPaid(orderId: string): Promise<void> {
    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.PAID,
        sellerOrders: { updateMany: { where: {}, data: { status: OrderStatus.PAID } } },
      },
    });

    // Post ledger entries for each seller order
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { sellerOrders: true },
    });

    for (const so of order?.sellerOrders ?? []) {
      const account = await this.prisma.sellerLedgerAccount.findUnique({
        where: { sellerProfileId: so.sellerProfileId },
      });
      if (!account) continue;

      await this.prisma.$transaction([
        this.prisma.sellerLedgerEntry.create({
          data: {
            accountId: account.id,
            sellerOrderId: so.id,
            entryType: LedgerEntryType.ORDER_REVENUE,
            amountMinorUnits: so.subtotalMinorUnits,
            currency: so.currency,
            reference: orderId,
            description: `Revenue from order ${orderId}`,
          },
        }),
        this.prisma.sellerLedgerEntry.create({
          data: {
            accountId: account.id,
            sellerOrderId: so.id,
            entryType: LedgerEntryType.PLATFORM_COMMISSION,
            amountMinorUnits: -so.commissionMinorUnits,
            currency: so.currency,
            reference: orderId,
            description: `Platform commission (${so.commissionBps} bps)`,
          },
        }),
        this.prisma.sellerLedgerEntry.create({
          data: {
            accountId: account.id,
            sellerOrderId: so.id,
            entryType: LedgerEntryType.SUPPLIER_EARNINGS,
            amountMinorUnits: so.sellerEarningsMinorUnits,
            currency: so.currency,
            reference: orderId,
            description: `Net earnings for order ${orderId}`,
          },
        }),
      ]);
    }
  }
}
