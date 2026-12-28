import { BadRequestException, Injectable } from '@nestjs/common';
import {
  BuyerType,
  OrderStatus,
  PaymentStatus,
  PayoutStatus,
  ProductStatus,
  RefundStatus,
  SellerType,
  SellerVerificationStatus,
  ShipmentStatus,
  TicketStatus,
  WholesaleRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AdminOperationsQueryDto, AdminOverviewQueryDto } from './dto/admin-query.dto';

export type ReportType =
  | 'orders'
  | 'users'
  | 'sellers'
  | 'products'
  | 'payments'
  | 'payouts'
  | 'refunds'
  | 'wholesale'
  | 'shipments'
  | 'ledger'
  | 'audit';

function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'bigint' ? value.toString() : value instanceof Date ? value.toISOString() : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  return [
    headers.map(csvEscape).join(','),
    ...rows.map((row) => row.map(csvEscape).join(',')),
  ].join('\n');
}

function bucketKey(date: Date, granularity: 'day' | 'week' | 'month' | 'year'): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  if (granularity === 'year') return `${y}`;
  if (granularity === 'month') return `${y}-${m}`;
  if (granularity === 'week') {
    const tmp = new Date(Date.UTC(y, date.getUTCMonth(), date.getUTCDate()));
    const day = tmp.getUTCDay() || 7;
    tmp.setUTCDate(tmp.getUTCDate() - day + 1);
    return `${tmp.getUTCFullYear()}-${String(tmp.getUTCMonth() + 1).padStart(2, '0')}-${String(tmp.getUTCDate()).padStart(2, '0')}`;
  }
  return `${y}-${m}-${d}`;
}

function sumByCurrency(rows: { currency: string; amount: bigint }[]) {
  const map = new Map<string, bigint>();
  for (const r of rows) {
    map.set(r.currency, (map.get(r.currency) ?? 0n) + r.amount);
  }
  return Array.from(map.entries()).map(([currency, amount]) => ({
    currency,
    amountMinorUnits: amount.toString(),
  }));
}

@Injectable()
export class AdminAnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private parseRange(query: AdminOverviewQueryDto) {
    const from = query.from ? new Date(query.from) : new Date(Date.now() - 30 * 86400000);
    const to = query.to ? new Date(query.to) : new Date();
    if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) to.setUTCHours(23, 59, 59, 999);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new BadRequestException('Invalid date range provided.');
    }
    if (from > to) throw new BadRequestException('The from date must be before the to date.');
    return { from, to, granularity: query.granularity ?? 'day' };
  }

  async overview(query: AdminOverviewQueryDto) {
    const { from, to, granularity } = this.parseRange(query);
    const range = { gte: from, lte: to };
    const now = new Date();
    const delayedWhere = {
      estimatedDelivery: { lt: now },
      status: { notIn: [ShipmentStatus.DELIVERED, ShipmentStatus.LOST, ShipmentStatus.RETURNED] },
    };

    const [
      users,
      buyers,
      businessBuyers,
      sellers,
      artisans,
      suppliers,
      verifiedSellers,
      pendingSellers,
      underReviewSellers,
      pendingBusinessBuyers,
      products,
      activeProducts,
      pendingProducts,
      orders,
      ordersAwaitingFulfillment,
      gmv,
      sellerFinancials,
      refundedTotals,
      pendingRefunds,
      pendingPayouts,
      outstandingPayoutTotals,
      failedPayments,
      disputedPayments,
      activeShipments,
      delayedShipments,
      openTickets,
      escalatedTickets,
      openRfqs,
      orderStatuses,
      sellerCountries,
      categories,
      periodOrders,
      periodUsers,
      recentOrders,
      recentRegistrations,
      recentActivities,
      topSellerGroups,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.buyerProfile.count(),
      this.prisma.buyerProfile.count({ where: { buyerType: BuyerType.BUSINESS } }),
      this.prisma.sellerProfile.count(),
      this.prisma.sellerProfile.count({
        where: { sellerType: { in: [SellerType.INDIVIDUAL_ARTISAN, SellerType.ARTISAN_COOPERATIVE] } },
      }),
      this.prisma.sellerProfile.count({
        where: { sellerType: { in: [SellerType.MANUFACTURER, SellerType.WHOLESALER, SellerType.AGRICULTURAL_SUPPLIER, SellerType.BRAND] } },
      }),
      this.prisma.sellerProfile.count({ where: { verificationStatus: SellerVerificationStatus.APPROVED } }),
      this.prisma.sellerProfile.count({ where: { verificationStatus: SellerVerificationStatus.PENDING } }),
      this.prisma.sellerProfile.count({ where: { verificationStatus: SellerVerificationStatus.UNDER_REVIEW } }),
      this.prisma.businessProfile.count({ where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } } }),
      this.prisma.product.count(),
      this.prisma.product.count({ where: { status: ProductStatus.ACTIVE } }),
      this.prisma.product.count({ where: { status: ProductStatus.PENDING_APPROVAL } }),
      this.prisma.order.count({ where: { placedAt: range } }),
      this.prisma.order.count({ where: { status: { in: [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.READY_FOR_SHIPMENT] } } }),
      this.prisma.order.groupBy({ by: ['currency'], where: { placedAt: range }, _sum: { totalMinorUnits: true } }),
      this.prisma.sellerOrder.groupBy({ by: ['currency'], where: { placedAt: range }, _sum: { commissionMinorUnits: true, sellerEarningsMinorUnits: true } }),
      this.prisma.refund.groupBy({ by: ['currency'], where: { status: RefundStatus.SUCCEEDED, createdAt: range }, _sum: { amountMinorUnits: true } }),
      this.prisma.refund.count({ where: { status: RefundStatus.PENDING } }),
      this.prisma.payout.count({ where: { status: PayoutStatus.PENDING } }),
      this.prisma.payout.groupBy({ by: ['currency'], where: { status: { in: [PayoutStatus.PENDING, PayoutStatus.APPROVED, PayoutStatus.PROCESSING] } }, _sum: { amountMinorUnits: true } }),
      this.prisma.payment.count({ where: { status: PaymentStatus.FAILED, createdAt: range } }),
      this.prisma.payment.count({ where: { status: PaymentStatus.DISPUTED } }),
      this.prisma.shipment.count({ where: { status: { in: [ShipmentStatus.PENDING, ShipmentStatus.COLLECTED, ShipmentStatus.IN_TRANSIT, ShipmentStatus.CUSTOMS] } } }),
      this.prisma.shipment.count({ where: delayedWhere }),
      this.prisma.supportTicket.count({ where: { status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.PENDING_CUSTOMER, TicketStatus.ESCALATED] } } }),
      this.prisma.supportTicket.count({ where: { status: TicketStatus.ESCALATED } }),
      this.prisma.wholesaleRequest.count({ where: { status: { in: [WholesaleRequestStatus.SUBMITTED, WholesaleRequestStatus.QUOTED, WholesaleRequestStatus.NEGOTIATING] } } }),
      this.prisma.order.groupBy({ by: ['status'], where: { placedAt: range }, _count: { _all: true } }),
      this.prisma.sellerProfile.groupBy({ by: ['country'], _count: { _all: true }, orderBy: { _count: { id: 'desc' } }, take: 8 }),
      this.prisma.product.groupBy({ by: ['categoryId'], where: { status: ProductStatus.ACTIVE }, _count: { _all: true }, orderBy: { _count: { id: 'desc' } }, take: 8 }),
      this.prisma.order.findMany({
        where: { placedAt: range },
        select: {
          placedAt: true,
          currency: true,
          totalMinorUnits: true,
          buyer: { select: { buyerType: true } },
        },
        orderBy: { placedAt: 'asc' },
        take: 2000,
      }),
      this.prisma.user.findMany({
        where: { createdAt: range },
        select: { createdAt: true },
        orderBy: { createdAt: 'asc' },
        take: 5000,
      }),
      this.prisma.order.findMany({
        take: 6,
        orderBy: { placedAt: 'desc' },
        select: {
          id: true,
          status: true,
          currency: true,
          totalMinorUnits: true,
          placedAt: true,
          buyer: { select: { displayName: true, buyerType: true, user: { select: { email: true } } } },
        },
      }),
      this.prisma.user.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          roles: true,
          status: true,
          emailVerified: true,
          createdAt: true,
        },
      }),
      this.prisma.auditLog.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          action: true,
          resource: true,
          resourceId: true,
          createdAt: true,
          user: { select: { email: true } },
        },
      }),
      this.prisma.sellerOrder.groupBy({
        by: ['sellerProfileId', 'currency'],
        where: { placedAt: range },
        _sum: { totalMinorUnits: true, commissionMinorUnits: true },
        _count: { _all: true },
        orderBy: { _sum: { totalMinorUnits: 'desc' } },
        take: 6,
      }),
    ]);

    const categoryIds = categories.map((item) => item.categoryId).filter((id): id is string => id !== null);
    const topSellerIds = [...new Set(topSellerGroups.map((s) => s.sellerProfileId))];

    const [categoryNames, topSellerProfiles] = await Promise.all([
      categoryIds.length
        ? this.prisma.category.findMany({ where: { id: { in: categoryIds } }, select: { id: true, name: true } })
        : Promise.resolve([]),
      topSellerIds.length
        ? this.prisma.sellerProfile.findMany({
            where: { id: { in: topSellerIds } },
            select: { id: true, businessName: true, sellerType: true, country: true, verificationStatus: true },
          })
        : Promise.resolve([]),
    ]);

    const categoryNameById = new Map(categoryNames.map((category) => [category.id, category.name]));
    const sellerById = new Map(topSellerProfiles.map((seller) => [seller.id, seller]));

    // Time-series aggregation
    const gmvByBucket = new Map<string, { orders: number; gmvMinor: bigint; retailMinor: bigint; wholesaleMinor: bigint }>();
    const retailTotals: { currency: string; amount: bigint }[] = [];
    const wholesaleTotals: { currency: string; amount: bigint }[] = [];

    for (const o of periodOrders) {
      const key = bucketKey(o.placedAt, granularity);
      const entry = gmvByBucket.get(key) ?? { orders: 0, gmvMinor: 0n, retailMinor: 0n, wholesaleMinor: 0n };
      entry.orders += 1;
      entry.gmvMinor += o.totalMinorUnits;
      if (o.buyer.buyerType === BuyerType.BUSINESS) {
        entry.wholesaleMinor += o.totalMinorUnits;
        wholesaleTotals.push({ currency: o.currency, amount: o.totalMinorUnits });
      } else {
        entry.retailMinor += o.totalMinorUnits;
        retailTotals.push({ currency: o.currency, amount: o.totalMinorUnits });
      }
      gmvByBucket.set(key, entry);
    }

    const regByBucket = new Map<string, number>();
    for (const u of periodUsers) {
      const key = bucketKey(u.createdAt, granularity);
      regByBucket.set(key, (regByBucket.get(key) ?? 0) + 1);
    }

    const commissionByCurrency = new Map(
      sellerFinancials.map((r) => [r.currency, r._sum.commissionMinorUnits ?? 0n]),
    );
    const refundByCurrency = new Map(
      refundedTotals.map((r) => [r.currency, r._sum.amountMinorUnits ?? 0n]),
    );
    const allCurrencies = new Set([...commissionByCurrency.keys(), ...refundByCurrency.keys()]);
    const netPlatformRevenue = Array.from(allCurrencies).map((currency) => ({
      currency,
      amountMinorUnits: ((commissionByCurrency.get(currency) ?? 0n) - (refundByCurrency.get(currency) ?? 0n)).toString(),
    }));

    // Build operational alerts from real counts
    const alerts: { severity: 'high' | 'medium' | 'low'; title: string; count: number; target: string }[] = [];
    if (pendingSellers + underReviewSellers > 0) alerts.push({ severity: 'medium', title: 'Seller applications awaiting verification', count: pendingSellers + underReviewSellers, target: 'sellers' });
    if (pendingBusinessBuyers > 0) alerts.push({ severity: 'medium', title: 'Wholesale business profiles pending review', count: pendingBusinessBuyers, target: 'sellers' });
    if (pendingProducts > 0) alerts.push({ severity: 'medium', title: 'Products awaiting catalog moderation', count: pendingProducts, target: 'products' });
    if (delayedShipments > 0) alerts.push({ severity: 'high', title: 'Delayed international or domestic shipments', count: delayedShipments, target: 'shipments' });
    if (disputedPayments > 0) alerts.push({ severity: 'high', title: 'Disputed payments requiring investigation', count: disputedPayments, target: 'disputes' });
    if (failedPayments > 0) alerts.push({ severity: 'high', title: 'Failed payments in selected period', count: failedPayments, target: 'payments' });
    if (pendingRefunds > 0) alerts.push({ severity: 'high', title: 'Pending refund requests awaiting approval', count: pendingRefunds, target: 'refunds' });
    if (pendingPayouts > 0) alerts.push({ severity: 'medium', title: 'Pending seller payout requests', count: pendingPayouts, target: 'payouts' });
    if (escalatedTickets > 0) alerts.push({ severity: 'high', title: 'Escalated support tickets', count: escalatedTickets, target: 'support' });

    const opsTotalCount =
      pendingSellers + underReviewSellers + pendingBusinessBuyers + pendingProducts +
      delayedShipments + disputedPayments + pendingRefunds + pendingPayouts + openTickets;

    return {
      range: { from: from.toISOString(), to: to.toISOString(), granularity },
      totals: {
        users,
        buyers,
        businessBuyers,
        sellers,
        artisans,
        suppliers,
        verifiedSellers,
        pendingSellers,
        underReviewSellers,
        pendingBusinessBuyers,
        products,
        activeProducts,
        pendingProducts,
        orders,
        ordersAwaitingFulfillment,
        openRfqs,
        openTickets,
        escalatedTickets,
        disputedPayments,
        opsTotalCount,
      },
      finance: {
        gmv: gmv.map((row) => ({ currency: row.currency, amountMinorUnits: (row._sum.totalMinorUnits ?? 0n).toString() })),
        commissions: sellerFinancials.map((row) => ({ currency: row.currency, amountMinorUnits: (row._sum.commissionMinorUnits ?? 0n).toString() })),
        sellerEarnings: sellerFinancials.map((row) => ({ currency: row.currency, amountMinorUnits: (row._sum.sellerEarningsMinorUnits ?? 0n).toString() })),
        refunds: refundedTotals.map((row) => ({ currency: row.currency, amountMinorUnits: (row._sum.amountMinorUnits ?? 0n).toString() })),
        netPlatformRevenue,
        outstandingPayoutAmount: outstandingPayoutTotals.map((row) => ({ currency: row.currency, amountMinorUnits: (row._sum.amountMinorUnits ?? 0n).toString() })),
        retailSales: sumByCurrency(retailTotals),
        wholesaleSales: sumByCurrency(wholesaleTotals),
        pendingRefunds,
        pendingPayouts,
        failedPayments,
        disputedPayments,
      },
      logistics: { activeShipments, delayedShipments },
      trends: {
        sales: Array.from(gmvByBucket.entries()).map(([period, v]) => ({
          period,
          orders: v.orders,
          gmvMinorUnits: v.gmvMinor.toString(),
          retailMinorUnits: v.retailMinor.toString(),
          wholesaleMinorUnits: v.wholesaleMinor.toString(),
        })),
        registrations: Array.from(regByBucket.entries()).map(([period, count]) => ({ period, count })),
      },
      ordersByStatus: Object.values(OrderStatus).map((status) => ({
        status,
        count: orderStatuses.find((item) => item.status === status)?._count._all ?? 0,
      })),
      sellersByCountry: sellerCountries.map((row) => ({ country: row.country, count: row._count._all })),
      productsByCategory: categories.map((row) => ({
        categoryId: row.categoryId,
        category: row.categoryId ? categoryNameById.get(row.categoryId) ?? 'Unknown category' : 'Uncategorized',
        count: row._count._all,
      })),
      topSellers: topSellerGroups.map((row) => {
        const s = sellerById.get(row.sellerProfileId);
        return {
          sellerProfileId: row.sellerProfileId,
          businessName: s?.businessName ?? 'Unknown seller',
          sellerType: s?.sellerType ?? null,
          country: s?.country ?? null,
          verificationStatus: s?.verificationStatus ?? null,
          currency: row.currency,
          orders: row._count._all,
          gmvMinorUnits: (row._sum.totalMinorUnits ?? 0n).toString(),
          commissionMinorUnits: (row._sum.commissionMinorUnits ?? 0n).toString(),
        };
      }),
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        status: o.status,
        currency: o.currency,
        totalMinorUnits: o.totalMinorUnits.toString(),
        placedAt: o.placedAt,
        buyerName: o.buyer.displayName,
        buyerEmail: o.buyer.user.email,
        buyerType: o.buyer.buyerType,
      })),
      recentRegistrations,
      recentActivities: recentActivities.map((a) => ({
        id: a.id,
        action: a.action,
        resource: a.resource,
        resourceId: a.resourceId,
        actorEmail: a.user?.email ?? 'system',
        createdAt: a.createdAt,
      })),
      alerts,
    };
  }

  async operationsCenter(query: AdminOperationsQueryDto, permissions: string[]) {
    const now = new Date();
    const DAY = 86_400_000;
    const can = (...codes: string[]) => permissions.includes('*') || codes.some((code) => permissions.includes(code));
    const canVerification = can('sellers.verify');
    const canProducts = can('products.review');
    const canOrders = can('orders.read', 'orders.manage');
    const canLogistics = can('logistics.manage');
    const canFinance = can('finance.read');
    const canRefunds = can('refunds.manage');
    const canPayouts = can('payouts.manage');
    const canDisputes = can('disputes.manage');
    const canSupport = can('support:read', 'support:write');
    const canAuthenticity = can('content.manage');

    const [sellers, businesses, products, shipments, orders, refunds, payouts, failedPayments, disputes, unprocessedEvents, tickets, certifications] = await Promise.all([
      canVerification ? this.prisma.sellerProfile.findMany({
        where: { verificationStatus: { in: [SellerVerificationStatus.PENDING, SellerVerificationStatus.UNDER_REVIEW] } },
        select: { id: true, businessName: true, sellerType: true, verificationStatus: true, country: true, createdAt: true, updatedAt: true },
      }) : [],
      canVerification ? this.prisma.businessProfile.findMany({
        where: { verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] } },
        select: { id: true, businessName: true, country: true, verificationStatus: true, createdAt: true, updatedAt: true },
      }) : [],
      canProducts ? this.prisma.product.findMany({
        where: { status: ProductStatus.PENDING_APPROVAL },
        select: { id: true, name: true, status: true, createdAt: true, updatedAt: true, seller: { select: { businessName: true } } },
      }) : [],
      canLogistics ? this.prisma.shipment.findMany({
        where: { OR: [
          { estimatedDelivery: { lt: now }, status: { notIn: [ShipmentStatus.DELIVERED, ShipmentStatus.LOST, ShipmentStatus.RETURNED] } },
          { status: ShipmentStatus.LOST },
        ] },
        select: { id: true, reference: true, status: true, destinationCountry: true, estimatedDelivery: true, createdAt: true, updatedAt: true, sellerOrder: { select: { orderId: true } } },
      }) : [],
      canOrders ? this.prisma.order.findMany({
        where: { status: { in: [OrderStatus.PAID, OrderStatus.PROCESSING, OrderStatus.READY_FOR_SHIPMENT] } },
        select: { id: true, status: true, placedAt: true, updatedAt: true },
      }) : [],
      canRefunds ? this.prisma.refund.findMany({
        where: { status: RefundStatus.PENDING },
        select: { id: true, orderId: true, reason: true, createdAt: true, updatedAt: true },
      }) : [],
      canPayouts ? this.prisma.payout.findMany({
        where: { status: PayoutStatus.PENDING },
        select: { id: true, createdAt: true, updatedAt: true, sellerProfile: { select: { businessName: true } } },
      }) : [],
      canFinance ? this.prisma.payment.findMany({
        where: { status: PaymentStatus.FAILED },
        select: { id: true, orderId: true, createdAt: true, updatedAt: true },
      }) : [],
      canDisputes ? this.prisma.payment.findMany({
        where: { status: PaymentStatus.DISPUTED },
        select: { id: true, orderId: true, createdAt: true, updatedAt: true },
      }) : [],
      canFinance ? this.prisma.paymentEvent.findMany({
        where: { processed: false },
        select: { id: true, paymentId: true, createdAt: true, processedAt: true },
      }) : [],
      canSupport ? this.prisma.supportTicket.findMany({
        where: { status: { in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.PENDING_CUSTOMER, TicketStatus.ESCALATED] }, OR: [
          { assignedToId: null },
          { category: { contains: 'COMPLAINT', mode: 'insensitive' } },
          { category: { contains: 'CLAIM', mode: 'insensitive' } },
          { category: { contains: 'DISPUTE', mode: 'insensitive' } },
        ] },
        select: { id: true, subject: true, category: true, priority: true, status: true, createdAt: true, updatedAt: true, assignedTo: { select: { staffProfile: { select: { fullName: true } } } } },
      }) : [],
      canAuthenticity ? this.prisma.productCertification.findMany({
        where: { expiresAt: { gte: now, lte: new Date(now.getTime() + 30 * DAY) } },
        select: { id: true, name: true, expiresAt: true, createdAt: true, product: { select: { id: true, name: true } } },
      }) : [],
    ]);

    type Priority = 'HIGH' | 'MEDIUM' | 'LOW';
    type Category = 'VERIFICATION' | 'PRODUCT_REVIEW' | 'ORDERS_LOGISTICS' | 'FINANCE' | 'SUPPORT_DISPUTES';
    type Item = {
      id: string; type: string; category: Category; title: string; description: string; priority: Priority;
      status: string; resourceId: string; resourceType: string; relatedParty: string | null;
      createdAt: Date; updatedAt: Date; assignedStaff: string | null; targetSection: string; targetRecordId: string; targetTab?: string;
    };
    const priorityForAge = (date: Date, highAfterMs: number): Priority => now.getTime() - date.getTime() >= highAfterMs ? 'HIGH' : 'MEDIUM';
    const orderIdsWithShipment = new Set(shipments.map((shipment) => shipment.sellerOrder.orderId));
    const items: Item[] = [
      ...sellers.map((seller) => ({ id: `seller:${seller.id}`, type: 'SELLER_VERIFICATION', category: 'VERIFICATION' as const, title: `Verify ${seller.businessName}`, description: `${seller.sellerType.replaceAll('_', ' ')} · ${seller.country}`, priority: priorityForAge(seller.updatedAt, 7 * DAY), status: seller.verificationStatus, resourceId: seller.id, resourceType: 'SellerProfile', relatedParty: seller.businessName, createdAt: seller.createdAt, updatedAt: seller.updatedAt, assignedStaff: null, targetSection: 'sellers', targetRecordId: seller.id })),
      ...businesses.map((business) => ({ id: `business:${business.id}`, type: 'BUSINESS_VERIFICATION', category: 'VERIFICATION' as const, title: `Verify business ${business.businessName}`, description: business.country, priority: priorityForAge(business.updatedAt, 7 * DAY), status: business.verificationStatus, resourceId: business.id, resourceType: 'BusinessProfile', relatedParty: business.businessName, createdAt: business.createdAt, updatedAt: business.updatedAt, assignedStaff: null, targetSection: 'sellers', targetTab: 'WHOLESALE_BIZ', targetRecordId: business.id })),
      ...products.map((product) => ({ id: `product:${product.id}`, type: 'PRODUCT_REVIEW', category: 'PRODUCT_REVIEW' as const, title: `Review ${product.name}`, description: `Submitted by ${product.seller.businessName}`, priority: priorityForAge(product.updatedAt, 7 * DAY), status: product.status, resourceId: product.id, resourceType: 'Product', relatedParty: product.seller.businessName, createdAt: product.createdAt, updatedAt: product.updatedAt, assignedStaff: null, targetSection: 'products', targetRecordId: product.id })),
      ...shipments.map((shipment) => ({ id: `shipment:${shipment.id}`, type: shipment.status === ShipmentStatus.LOST ? 'FAILED_DELIVERY' : 'DELAYED_SHIPMENT', category: 'ORDERS_LOGISTICS' as const, title: shipment.status === ShipmentStatus.LOST ? `Failed delivery ${shipment.reference}` : `Delayed shipment ${shipment.reference}`, description: shipment.destinationCountry ?? 'Destination not recorded', priority: 'HIGH' as const, status: shipment.status, resourceId: shipment.id, resourceType: 'Shipment', relatedParty: null, createdAt: shipment.createdAt, updatedAt: shipment.updatedAt, assignedStaff: null, targetSection: 'trade', targetTab: 'shipments', targetRecordId: shipment.id })),
      ...orders.filter((order) => !orderIdsWithShipment.has(order.id)).map((order) => ({ id: `order:${order.id}`, type: 'ORDER_FULFILLMENT', category: 'ORDERS_LOGISTICS' as const, title: `Order awaiting fulfillment`, description: `Order ${order.id}`, priority: priorityForAge(order.placedAt, 2 * DAY), status: order.status, resourceId: order.id, resourceType: 'Order', relatedParty: `Order ${order.id}`, createdAt: order.placedAt, updatedAt: order.updatedAt, assignedStaff: null, targetSection: 'orders', targetRecordId: order.id })),
      ...refunds.map((refund) => ({ id: `refund:${refund.id}`, type: 'PENDING_REFUND', category: 'FINANCE' as const, title: 'Refund request awaiting review', description: refund.reason, priority: priorityForAge(refund.createdAt, 2 * DAY), status: 'PENDING', resourceId: refund.id, resourceType: 'Refund', relatedParty: refund.orderId ? `Order ${refund.orderId}` : null, createdAt: refund.createdAt, updatedAt: refund.updatedAt, assignedStaff: null, targetSection: 'payments', targetTab: 'refunds', targetRecordId: refund.id })),
      ...payouts.map((payout) => ({ id: `payout:${payout.id}`, type: 'PENDING_PAYOUT', category: 'FINANCE' as const, title: 'Seller payout awaiting review', description: payout.sellerProfile.businessName, priority: priorityForAge(payout.createdAt, 3 * DAY), status: 'PENDING', resourceId: payout.id, resourceType: 'Payout', relatedParty: payout.sellerProfile.businessName, createdAt: payout.createdAt, updatedAt: payout.updatedAt, assignedStaff: null, targetSection: 'payments', targetTab: 'payouts', targetRecordId: payout.id })),
      ...failedPayments.map((payment) => ({ id: `payment-failed:${payment.id}`, type: 'FAILED_PAYMENT', category: 'FINANCE' as const, title: 'Payment failed', description: `Order ${payment.orderId}`, priority: 'MEDIUM' as const, status: 'FAILED', resourceId: payment.id, resourceType: 'Payment', relatedParty: `Order ${payment.orderId}`, createdAt: payment.createdAt, updatedAt: payment.updatedAt, assignedStaff: null, targetSection: 'payments', targetTab: 'payments', targetRecordId: payment.id })),
      ...disputes.map((payment) => ({ id: `payment-disputed:${payment.id}`, type: 'PAYMENT_DISPUTE', category: 'SUPPORT_DISPUTES' as const, title: 'Payment dispute requires review', description: `Order ${payment.orderId}`, priority: 'HIGH' as const, status: 'DISPUTED', resourceId: payment.id, resourceType: 'Payment', relatedParty: `Order ${payment.orderId}`, createdAt: payment.createdAt, updatedAt: payment.updatedAt, assignedStaff: null, targetSection: 'payments', targetTab: 'payments', targetRecordId: payment.id })),
      ...unprocessedEvents.map((event) => ({ id: `event:${event.id}`, type: 'UNRECONCILED_PAYMENT_EVENT', category: 'FINANCE' as const, title: 'Payment event needs reconciliation', description: 'Provider event has not been processed', priority: priorityForAge(event.createdAt, DAY), status: 'UNPROCESSED', resourceId: event.paymentId, resourceType: 'Payment', relatedParty: null, createdAt: event.createdAt, updatedAt: event.processedAt ?? event.createdAt, assignedStaff: null, targetSection: 'payments', targetTab: 'payments', targetRecordId: event.paymentId })),
      ...tickets.map((ticket) => {
        const complaint = /COMPLAINT|CLAIM|DISPUTE/i.test(ticket.category);
        return { id: `ticket:${ticket.id}`, type: complaint ? 'OPEN_COMPLAINT' : 'UNASSIGNED_SUPPORT', category: 'SUPPORT_DISPUTES' as const, title: ticket.subject, description: ticket.category, priority: ticket.status === TicketStatus.ESCALATED || ticket.priority === 'URGENT' || ticket.priority === 'HIGH' ? 'HIGH' as const : ticket.priority === 'LOW' ? 'LOW' as const : 'MEDIUM' as const, status: ticket.status, resourceId: ticket.id, resourceType: 'SupportTicket', relatedParty: 'Customer account', createdAt: ticket.createdAt, updatedAt: ticket.updatedAt, assignedStaff: ticket.assignedTo?.staffProfile?.fullName ?? null, targetSection: 'trade', targetTab: 'support', targetRecordId: ticket.id };
      }),
      ...certifications.map((certification) => ({ id: `certification:${certification.id}`, type: 'EXPIRING_CERTIFICATION', category: 'VERIFICATION' as const, title: `Provenance record expiring: ${certification.name}`, description: certification.product.name, priority: 'LOW' as const, status: 'EXPIRING_SOON', resourceId: certification.id, resourceType: 'ProductCertification', relatedParty: certification.product.name, createdAt: certification.createdAt, updatedAt: certification.expiresAt ?? certification.createdAt, assignedStaff: null, targetSection: 'trade', targetTab: 'authenticity', targetRecordId: certification.id })),
    ];

    // A payment can have several unprocessed provider events; keep one actionable
    // task per payment until the existing payment workflow processes the event.
    const uniqueItems = Array.from(new Map(items.map((item) => [item.id.startsWith('event:') ? `event-payment:${item.resourceId}` : item.id, item])).values());
    const filtered = uniqueItems.filter((item) =>
      (!query.category || item.category === query.category) &&
      (!query.priority || item.priority === query.priority) &&
      (!query.status || item.status.toLowerCase() === query.status.toLowerCase()) &&
      (!query.q || `${item.title} ${item.description} ${item.resourceId} ${item.relatedParty ?? ''}`.toLowerCase().includes(query.q.toLowerCase().trim())),
    );
    const priorityWeight: Record<Priority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };
    const direction = query.sortDir === 'desc' ? -1 : 1;
    filtered.sort((a, b) => {
      if (query.sortBy === 'priority') return (priorityWeight[a.priority] - priorityWeight[b.priority]) * direction || a.createdAt.getTime() - b.createdAt.getTime();
      if (query.sortBy === 'title') return a.title.localeCompare(b.title) * direction;
      if (query.sortBy === 'status') return a.status.localeCompare(b.status) * direction;
      const field = query.sortBy === 'updatedAt' ? 'updatedAt' : 'createdAt';
      return (a[field].getTime() - b[field].getTime()) * direction;
    });
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const pageItems = filtered.slice((page - 1) * limit, page * limit).map((item) => ({ ...item, createdAt: item.createdAt.toISOString(), updatedAt: item.updatedAt.toISOString() }));
    const countBy = (field: 'category' | 'priority') => uniqueItems.reduce<Record<string, number>>((counts, item) => { counts[item[field]] = (counts[item[field]] ?? 0) + 1; return counts; }, {});
    const categories = countBy('category');
    const priorities = countBy('priority');

    return {
      summary: {
        totalOpenTasks: uniqueItems.length,
        highPriority: priorities.HIGH ?? 0,
        pendingVerifications: uniqueItems.filter((item) => item.category === 'VERIFICATION' && item.type !== 'EXPIRING_CERTIFICATION').length,
        pendingProductReviews: uniqueItems.filter((item) => item.category === 'PRODUCT_REVIEW').length,
        shipmentExceptions: uniqueItems.filter((item) => item.type === 'DELAYED_SHIPMENT' || item.type === 'FAILED_DELIVERY').length,
        pendingFinancialActions: uniqueItems.filter((item) => item.category === 'FINANCE' || item.type === 'PAYMENT_DISPUTE').length,
        unassignedSupportTickets: uniqueItems.filter((item) => item.type === 'UNASSIGNED_SUPPORT').length,
        byCategory: categories,
        byPriority: priorities,
      },
      items: pageItems,
      page,
      limit,
      total: filtered.length,
      totalPages: Math.ceil(filtered.length / limit),
    };
  }

  async analyticsInsights(query: AdminOverviewQueryDto) {
    const overview = await this.overview(query);
    const { from, to } = this.parseRange(query);
    const range = { gte: from, lte: to };

    const [
      rfqStatuses,
      sellerTypes,
      buyerCountries,
      productStatuses,
      paidOrders,
      totalRegisteredInPeriod,
    ] = await this.prisma.$transaction([
      this.prisma.wholesaleRequest.groupBy({ by: ['status'], where: { createdAt: range }, _count: { _all: true } }),
      this.prisma.sellerProfile.groupBy({ by: ['sellerType'], _count: { _all: true } }),
      this.prisma.buyerProfile.groupBy({ by: ['country'], _count: { _all: true }, orderBy: { _count: { id: 'desc' } }, take: 10 }),
      this.prisma.product.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.order.count({ where: { placedAt: range, status: { notIn: [OrderStatus.PENDING_PAYMENT, OrderStatus.CANCELLED] } } }),
      this.prisma.user.count({ where: { createdAt: range } }),
    ]);

    return {
      overview,
      wholesaleByStatus: rfqStatuses.map((r) => ({ status: r.status, count: r._count._all })),
      sellersByType: sellerTypes.map((r) => ({ type: r.sellerType, count: r._count._all })),
      buyersByCountry: buyerCountries.map((r) => ({ country: r.country, count: r._count._all })),
      productsByStatus: productStatuses.map((r) => ({ status: r.status, count: r._count._all })),
      conversion: {
        registeredUsersInPeriod: totalRegisteredInPeriod,
        ordersPlacedInPeriod: overview.totals.orders,
        paidOrdersInPeriod: paidOrders,
        orderToPaidRatePct: overview.totals.orders > 0 ? Math.round((paidOrders / overview.totals.orders) * 1000) / 10 : 0,
      },
    };
  }

  async exportCsvReport(type: ReportType, query: AdminOverviewQueryDto): Promise<{ filename: string; csv: string }> {
    const { from, to } = this.parseRange(query);
    const range = { gte: from, lte: to };
    const dateStamp = new Date().toISOString().slice(0, 10);

    switch (type) {
      case 'orders': {
        const rows = await this.prisma.order.findMany({
          where: { placedAt: range },
          orderBy: { placedAt: 'desc' },
          take: 5000,
          include: { buyer: { select: { displayName: true, buyerType: true, user: { select: { email: true } } } } },
        });
        return {
          filename: `origin-orders-${dateStamp}.csv`,
          csv: toCsv(
            ['Order ID', 'Status', 'Buyer', 'Email', 'Buyer Type', 'Currency', 'Subtotal (minor)', 'Shipping (minor)', 'Discount (minor)', 'Total (minor)', 'Placed At'],
            rows.map((r) => [r.id, r.status, r.buyer.displayName, r.buyer.user.email, r.buyer.buyerType, r.currency, r.subtotalMinorUnits, r.shippingMinorUnits, r.discountMinorUnits, r.totalMinorUnits, r.placedAt]),
          ),
        };
      }
      case 'users': {
        const rows = await this.prisma.user.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5000,
          select: { id: true, email: true, roles: true, status: true, emailVerified: true, createdAt: true },
        });
        return {
          filename: `origin-users-${dateStamp}.csv`,
          csv: toCsv(
            ['User ID', 'Email', 'Roles', 'Status', 'Email Verified', 'Created At'],
            rows.map((r) => [r.id, r.email, r.roles.join(';'), r.status, r.emailVerified, r.createdAt]),
          ),
        };
      }
      case 'sellers': {
        const rows = await this.prisma.sellerProfile.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5000,
          select: { id: true, businessName: true, sellerType: true, country: true, city: true, verificationStatus: true, isActive: true, commissionRateBps: true, verifiedAt: true, createdAt: true },
        });
        return {
          filename: `origin-sellers-${dateStamp}.csv`,
          csv: toCsv(
            ['Seller ID', 'Business Name', 'Type', 'Country', 'City', 'Verification Status', 'Active', 'Commission (bps)', 'Verified At', 'Created At'],
            rows.map((r) => [r.id, r.businessName, r.sellerType, r.country, r.city, r.verificationStatus, r.isActive, r.commissionRateBps, r.verifiedAt, r.createdAt]),
          ),
        };
      }
      case 'products': {
        const rows = await this.prisma.product.findMany({
          orderBy: { createdAt: 'desc' },
          take: 5000,
          select: { id: true, name: true, status: true, countryOfOrigin: true, priceCurrency: true, wholesalePriceMinorUnits: true, retailPriceMinorUnits: true, moq: true, createdAt: true, seller: { select: { businessName: true } }, category: { select: { name: true } } },
        });
        return {
          filename: `origin-products-${dateStamp}.csv`,
          csv: toCsv(
            ['Product ID', 'Name', 'Seller', 'Category', 'Status', 'Origin', 'Currency', 'Wholesale Price (minor)', 'Retail Price (minor)', 'MOQ', 'Created At'],
            rows.map((r) => [r.id, r.name, r.seller.businessName, r.category?.name ?? '', r.status, r.countryOfOrigin, r.priceCurrency, r.wholesalePriceMinorUnits, r.retailPriceMinorUnits, r.moq, r.createdAt]),
          ),
        };
      }
      case 'payments': {
        const rows = await this.prisma.payment.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          select: { id: true, orderId: true, provider: true, status: true, currency: true, amountMinorUnits: true, internalReference: true, providerReference: true, verifiedAt: true, createdAt: true },
        });
        return {
          filename: `origin-payments-${dateStamp}.csv`,
          csv: toCsv(
            ['Payment ID', 'Order ID', 'Provider', 'Status', 'Currency', 'Amount (minor)', 'Internal Ref', 'Provider Ref', 'Verified At', 'Created At'],
            rows.map((r) => [r.id, r.orderId, r.provider, r.status, r.currency, r.amountMinorUnits, r.internalReference, r.providerReference, r.verifiedAt, r.createdAt]),
          ),
        };
      }
      case 'payouts': {
        const rows = await this.prisma.payout.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          select: { id: true, status: true, currency: true, amountMinorUnits: true, paymentMethod: true, providerReference: true, approvedBy: true, processedAt: true, createdAt: true, sellerProfile: { select: { businessName: true } } },
        });
        return {
          filename: `origin-payouts-${dateStamp}.csv`,
          csv: toCsv(
            ['Payout ID', 'Seller', 'Status', 'Currency', 'Amount (minor)', 'Method', 'Provider Ref', 'Approved By', 'Processed At', 'Created At'],
            rows.map((r) => [r.id, r.sellerProfile.businessName, r.status, r.currency, r.amountMinorUnits, r.paymentMethod, r.providerReference, r.approvedBy, r.processedAt, r.createdAt]),
          ),
        };
      }
      case 'refunds': {
        const rows = await this.prisma.refund.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
        });
        return {
          filename: `origin-refunds-${dateStamp}.csv`,
          csv: toCsv(
            ['Refund ID', 'Payment ID', 'Order ID', 'Status', 'Currency', 'Amount (minor)', 'Reason', 'Approved By', 'Processed At', 'Created At'],
            rows.map((r) => [r.id, r.paymentId, r.orderId, r.status, r.currency, r.amountMinorUnits, r.reason, r.approvedBy, r.processedAt, r.createdAt]),
          ),
        };
      }
      case 'wholesale': {
        const rows = await this.prisma.wholesaleRequest.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          include: { businessProfile: { select: { businessName: true, country: true } }, _count: { select: { items: true, quotations: true } } },
        });
        return {
          filename: `origin-wholesale-rfqs-${dateStamp}.csv`,
          csv: toCsv(
            ['RFQ ID', 'Title', 'Business', 'Country', 'Status', 'Items', 'Quotations', 'Delivery Country', 'Created At'],
            rows.map((r) => [r.id, r.title, r.businessProfile.businessName, r.businessProfile.country, r.status, r._count.items, r._count.quotations, r.deliveryCountry, r.createdAt]),
          ),
        };
      }
      case 'shipments': {
        const rows = await this.prisma.shipment.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          include: { shippingProvider: { select: { name: true } } },
        });
        return {
          filename: `origin-shipments-${dateStamp}.csv`,
          csv: toCsv(
            ['Shipment ID', 'Reference', 'Seller Order ID', 'Carrier', 'Tracking Number', 'Status', 'Origin', 'Destination', 'Est Delivery', 'Delivered At'],
            rows.map((r) => [r.id, r.reference, r.sellerOrderId, r.shippingProvider?.name ?? '', r.trackingNumber, r.status, r.originCountry, r.destinationCountry, r.estimatedDelivery, r.deliveredAt]),
          ),
        };
      }
      case 'ledger': {
        const rows = await this.prisma.sellerLedgerEntry.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          include: { account: { select: { sellerProfile: { select: { businessName: true } } } } },
        });
        return {
          filename: `origin-ledger-${dateStamp}.csv`,
          csv: toCsv(
            ['Entry ID', 'Seller', 'Type', 'Currency', 'Amount (minor)', 'Reference', 'Description', 'Created At'],
            rows.map((r) => [r.id, r.account.sellerProfile.businessName, r.entryType, r.currency, r.amountMinorUnits, r.reference, r.description, r.createdAt]),
          ),
        };
      }
      case 'audit': {
        const rows = await this.prisma.auditLog.findMany({
          where: { createdAt: range },
          orderBy: { createdAt: 'desc' },
          take: 5000,
          include: { user: { select: { email: true } } },
        });
        return {
          filename: `origin-audit-logs-${dateStamp}.csv`,
          csv: toCsv(
            ['Audit ID', 'Actor', 'Action', 'Resource', 'Resource ID', 'Created At'],
            rows.map((r) => [r.id, r.user?.email ?? 'system', r.action, r.resource, r.resourceId, r.createdAt]),
          ),
        };
      }
      default:
        throw new BadRequestException(`Unsupported report type: ${String(type)}`);
    }
  }
}
