import {
  Injectable, NotFoundException, BadRequestException,
  ForbiddenException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { InventoryService } from '../inventory/inventory.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import {
  calculateCommission, calculateSupplierEarnings, toMinorUnits,
} from '../common/utilities/money';
import { OrderStatus, UserRole, LedgerEntryType } from '@prisma/client';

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
  ) {}

  /**
   * Create an order from the buyer's cart.
   * - Backend recalculates all prices from DB (never trusts frontend totals)
   * - Splits into per-supplier SellerOrders
   * - Records price snapshots on each OrderItem
   */
  async createFromCart(user: JwtPayload, addressId?: string) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
    if (!buyer) throw new ForbiddenException('Buyer profile not found.');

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
      const sellerProfileId = item.product.sellerProfileId;
      if (!bySupplier.has(sellerProfileId)) bySupplier.set(sellerProfileId, []);
      bySupplier.get(sellerProfileId)!.push(item);
    }

    return this.prisma.$transaction(async (tx) => {
      let orderTotal = 0n;
      const sellerOrdersData: Array<{
        sellerProfileId: string;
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

        sellerOrdersData.push({ sellerProfileId: suppId, items, subtotal, commission, earnings, commissionBps });
        orderTotal += subtotal;
      }

      // Create parent order
      const order = await tx.order.create({
        data: {
          buyerProfileId: buyer.id,
          addressId: addressId ?? undefined,
          currency: 'USD',
          subtotalMinorUnits: orderTotal,
          totalMinorUnits: orderTotal,
          status: OrderStatus.PENDING_PAYMENT,
        },
      });

      // Create per-supplier orders and items
      for (const sd of sellerOrdersData) {
        const sellerOrder = await tx.sellerOrder.create({
          data: {
            orderId: order.id,
            sellerProfileId: sd.sellerProfileId,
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
          where: { sellerProfileId: sd.sellerProfileId },
          create: { sellerProfileId: sd.sellerProfileId, currency: 'USD' },
          update: {},
        });
      }

      // Clear cart
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return this.findOne(order.id, user);
    });
  }

  async findOne(id: string, user: JwtPayload) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        sellerOrders: {
          include: {
            items: true,
            supplier: { select: { businessName: true, country: true } },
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
      const seller = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
      const hasOrder = order.sellerOrders.some((so) => so.sellerProfileId === seller?.id);
      if (!hasOrder) throw new ForbiddenException('You do not have access to this order.');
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
            include: { items: { take: 2 }, supplier: { select: { businessName: true } } },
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
