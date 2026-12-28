import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ProductStatus, OrderStatus, LedgerEntryType } from '@prisma/client';

type Period = '7d' | '30d' | '90d' | '12m';

function periodToDays(period: Period): number {
  return { '7d': 7, '30d': 30, '90d': 90, '12m': 365 }[period];
}

@Injectable()
export class SellerDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveSellerProfile(userId: string) {
    const profile = await this.prisma.sellerProfile.findUnique({ where: { userId } });
    if (!profile) throw new NotFoundException('Seller profile not found.');
    return profile;
  }

  // -------------------------------------------------------------------------
  // KPI aggregations
  // -------------------------------------------------------------------------
  async getKpis(userId: string) {
    const seller = await this.resolveSellerProfile(userId);

    const [
      totalProducts,
      activeProducts,
      pendingApproval,
      totalOrders,
      pendingOrders,
      processingOrders,
      completedOrders,
      cancelledOrders,
      distinctBuyers,
      ledgerAccount,
    ] = await this.prisma.$transaction([
      this.prisma.product.count({ where: { sellerProfileId: seller.id } }),
      this.prisma.product.count({ where: { sellerProfileId: seller.id, status: ProductStatus.ACTIVE } }),
      this.prisma.product.count({ where: { sellerProfileId: seller.id, status: ProductStatus.PENDING_APPROVAL } }),
      this.prisma.sellerOrder.count({ where: { sellerProfileId: seller.id } }),
      this.prisma.sellerOrder.count({ where: { sellerProfileId: seller.id, status: OrderStatus.PENDING_PAYMENT } }),
      this.prisma.sellerOrder.count({ where: { sellerProfileId: seller.id, status: OrderStatus.PROCESSING } }),
      this.prisma.sellerOrder.count({ where: { sellerProfileId: seller.id, status: { in: [OrderStatus.DELIVERED, OrderStatus.PAID] } } }),
      this.prisma.sellerOrder.count({ where: { sellerProfileId: seller.id, status: OrderStatus.CANCELLED } }),
      this.prisma.sellerOrder.findMany({
        where: { sellerProfileId: seller.id },
        select: { order: { select: { buyerProfileId: true } } },
        distinct: ['orderId'],
      }),      this.prisma.sellerLedgerAccount.findUnique({
        where: { sellerProfileId: seller.id },
        include: { entries: true },
      }),
    ]);

    const totalCustomers = new Set(distinctBuyers.map((so) => so.order.buyerProfileId)).size;

    // Financial aggregations from ledger
    const totalSalesMinorUnits = ledgerAccount
      ? ledgerAccount.entries
          .filter((e) => e.entryType === LedgerEntryType.ORDER_REVENUE)
          .reduce((sum, e) => sum + e.amountMinorUnits, 0n)
          .toString()
      : '0';

    const totalEarningsMinorUnits = ledgerAccount
      ? ledgerAccount.entries
          .filter((e) => e.entryType === LedgerEntryType.SUPPLIER_EARNINGS)
          .reduce((sum, e) => sum + e.amountMinorUnits, 0n)
          .toString()
      : '0';

    const paidOutMinorUnits = ledgerAccount
      ? ledgerAccount.entries
          .filter((e) => e.entryType === LedgerEntryType.PAYOUT_DEBIT)
          .reduce((sum, e) => sum + e.amountMinorUnits, 0n)
          .toString()
      : '0';

    // Pending payout = earnings minus paid-out amount
    const pendingPayoutMinorUnits = (
      BigInt(totalEarningsMinorUnits) - BigInt(paidOutMinorUnits)
    ).toString();

    return {
      products: {
        total: totalProducts,
        active: activeProducts,
        pendingApproval,
        draft: totalProducts - activeProducts - pendingApproval,
      },
      orders: {
        total: totalOrders,
        pending: pendingOrders,
        processing: processingOrders,
        completed: completedOrders,
        cancelled: cancelledOrders,
      },
      customers: { total: totalCustomers },
      finance: {
        currency: ledgerAccount?.currency ?? 'USD',
        totalSalesMinorUnits,
        totalEarningsMinorUnits,
        pendingPayoutMinorUnits,
      },
      seller: {
        verificationStatus: seller.verificationStatus,
        isActive: seller.isActive,
        businessName: seller.businessName,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Time-series analytics
  // -------------------------------------------------------------------------
  async getAnalytics(userId: string, period: Period) {
    const seller = await this.resolveSellerProfile(userId);
    const days = periodToDays(period);
    const from = new Date(Date.now() - days * 86400000);

    // Fetch all seller orders in the range
    const sellerOrders = await this.prisma.sellerOrder.findMany({
      where: {
        sellerProfileId: seller.id,
        placedAt: { gte: from },
      },
      select: {
        placedAt: true,
        subtotalMinorUnits: true,
        sellerEarningsMinorUnits: true,
        status: true,
      },
    });

    // Bucket by day (YYYY-MM-DD)
    const buckets = new Map<string, { date: string; orders: number; revenueMinorUnits: bigint; earningsMinorUnits: bigint }>();

    for (const so of sellerOrders) {
      const date = so.placedAt.toISOString().slice(0, 10);
      if (!buckets.has(date)) {
        buckets.set(date, { date, orders: 0, revenueMinorUnits: 0n, earningsMinorUnits: 0n });
      }
      const b = buckets.get(date)!;
      b.orders += 1;
      b.revenueMinorUnits += so.subtotalMinorUnits;
      b.earningsMinorUnits += so.sellerEarningsMinorUnits;
    }

    // Build complete date range (fill gaps with zero)
    const series: Array<{ date: string; orders: number; revenueMinorUnits: string; earningsMinorUnits: string }> = [];
    for (let d = 0; d < days; d++) {
      const dt = new Date(from.getTime() + d * 86400000).toISOString().slice(0, 10);
      const b = buckets.get(dt) ?? { date: dt, orders: 0, revenueMinorUnits: 0n, earningsMinorUnits: 0n };
      series.push({
        date: b.date,
        orders: b.orders,
        revenueMinorUnits: b.revenueMinorUnits.toString(),
        earningsMinorUnits: b.earningsMinorUnits.toString(),
      });
    }

    // Order status breakdown
    const statusBreakdown = await this.prisma.sellerOrder.groupBy({
      by: ['status'],
      where: { sellerProfileId: seller.id, placedAt: { gte: from } },
      _count: { _all: true },
    });

    // Top products by revenue
    const topProducts = await this.prisma.orderItem.groupBy({
      by: ['productId', 'productNameSnapshot'],
      where: {
        sellerOrder: {
          sellerProfileId: seller.id,
          placedAt: { gte: from },
        },
      },
      _sum: { subtotalMinorUnits: true, quantity: true },
      _count: { _all: true },
      orderBy: { _sum: { subtotalMinorUnits: 'desc' } },
      take: 5,
    });

    return {
      period,
      from: from.toISOString(),
      to: new Date().toISOString(),
      series,
      ordersByStatus: statusBreakdown.map((row) => ({
        status: row.status,
        count: row._count._all,
      })),
      topProducts: topProducts.map((row) => ({
        productId: row.productId,
        name: row.productNameSnapshot,
        revenueMinorUnits: (row._sum.subtotalMinorUnits ?? 0n).toString(),
        quantity: row._sum.quantity ?? 0,
        orderCount: row._count._all,
      })),
    };
  }

  // -------------------------------------------------------------------------
  // Seller-scoped orders
  // -------------------------------------------------------------------------
  async getOrders(userId: string, page: number, limit: number, status?: string) {
    const seller = await this.resolveSellerProfile(userId);
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = { sellerProfileId: seller.id };
    if (status) {
      const statuses = status.split(',').filter(Boolean) as OrderStatus[];
      where['status'] = { in: statuses };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.sellerOrder.findMany({
        where,
        skip,
        take: limit,
        orderBy: { placedAt: 'desc' },
        include: {
          items: {
            take: 3,
            include: {
              product: {
                select: {
                  images: { where: { isPrimary: true }, take: 1, select: { url: true } },
                },
              },
            },
          },
          order: {
            include: {
              buyer: {
                select: {
                  displayName: true,
                  country: true,
                  user: { select: { email: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.sellerOrder.count({ where }),
    ]);

    return {
      items: items.map((so) => ({
        id: so.id,
        orderId: so.orderId,
        status: so.status,
        currency: so.currency,
        subtotalMinorUnits: so.subtotalMinorUnits.toString(),
        sellerEarningsMinorUnits: so.sellerEarningsMinorUnits.toString(),
        commissionMinorUnits: so.commissionMinorUnits.toString(),
        placedAt: so.order.placedAt,
        buyer: {
          name: so.order.buyer?.displayName ?? 'Unknown',
          country: so.order.buyer?.country ?? '',
          email: so.order.buyer?.user?.email ?? '',
        },
        lineItems: so.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          name: item.productNameSnapshot,
          quantity: item.quantity,
          unitPriceMinorUnits: item.unitPriceMinorUnits.toString(),
          subtotalMinorUnits: item.subtotalMinorUnits.toString(),
          currency: item.currency,
          imageUrl: item.product?.images?.[0]?.url ?? null,
        })),
      })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  // -------------------------------------------------------------------------
  // Product summary counts
  // -------------------------------------------------------------------------
  async getProductSummary(userId: string) {
    const seller = await this.resolveSellerProfile(userId);

    const counts = await this.prisma.product.groupBy({
      by: ['status'],
      where: { sellerProfileId: seller.id },
      _count: { _all: true },
    });

    const summary: Record<string, number> = {
      DRAFT: 0,
      PENDING_APPROVAL: 0,
      ACTIVE: 0,
      REJECTED: 0,
      ARCHIVED: 0,
    };
    for (const row of counts) {
      summary[row.status] = row._count._all;
    }

    const total = Object.values(summary).reduce((s, n) => s + n, 0);
    return { total, ...summary };
  }

  // -------------------------------------------------------------------------
  // Distinct customers
  // -------------------------------------------------------------------------
  async getCustomers(userId: string, page: number, limit: number) {
    const seller = await this.resolveSellerProfile(userId);
    const skip = (page - 1) * limit;

    // Get distinct buyer profile IDs
    const allBuyerIds = await this.prisma.sellerOrder.findMany({
      where: { sellerProfileId: seller.id },
      select: { order: { select: { buyerProfileId: true } } },
      distinct: ['orderId'],
    });

    const buyerIdSet = [...new Set(allBuyerIds.map((r) => r.order.buyerProfileId))];
    const total = buyerIdSet.length;
    const paginatedIds = buyerIdSet.slice(skip, skip + limit);

    const buyers = await this.prisma.buyerProfile.findMany({
      where: { id: { in: paginatedIds } },
      select: {
        id: true,
        displayName: true,
        country: true,
        createdAt: true,
        user: { select: { email: true } },
        orders: {
          where: {
            sellerOrders: { some: { sellerProfileId: seller.id } },
          },
          select: { totalMinorUnits: true, placedAt: true, currency: true },
        },
      },
    });

    const items = buyers.map((buyer) => {
      const orderCount = buyer.orders.length;
      const totalSpentMinorUnits = buyer.orders
        .reduce((sum, o) => sum + o.totalMinorUnits, 0n)
        .toString();
      const lastOrderAt = buyer.orders.sort(
        (a, b) => b.placedAt.getTime() - a.placedAt.getTime(),
      )[0]?.placedAt ?? null;

      return {
        id: buyer.id,
        name: buyer.displayName,
        email: buyer.user.email,
        country: buyer.country,
        orderCount,
        totalSpentMinorUnits,
        currency: buyer.orders[0]?.currency ?? 'USD',
        lastOrderAt,
        customerSince: buyer.createdAt,
      };
    });

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // -------------------------------------------------------------------------
  // Activity feed — recent meaningful events for the authenticated seller
  // -------------------------------------------------------------------------
  async getActivity(userId: string) {
    const seller = await this.resolveSellerProfile(userId);

    // Fetch recent orders (last 10)
    const recentOrders = await this.prisma.sellerOrder.findMany({
      where: { sellerProfileId: seller.id },
      orderBy: { placedAt: 'desc' },
      take: 10,
      select: {
        id: true,
        status: true,
        placedAt: true,
        totalMinorUnits: true,
        currency: true,
        order: { select: { buyer: { select: { displayName: true } } } },
      },
    });

    // Fetch recent product status changes (last 5)
    const recentProducts = await this.prisma.product.findMany({
      where: { sellerProfileId: seller.id },
      orderBy: { updatedAt: 'desc' },
      take: 5,
      select: { id: true, name: true, status: true, updatedAt: true },
    });

    // Fetch recent verification records (last 3)
    const verificationRecords = await this.prisma.sellerVerification.findMany({
      where: { sellerProfileId: seller.id },
      orderBy: { submittedAt: 'desc' },
      take: 3,
      select: { id: true, status: true, submittedAt: true, reviewedAt: true, notes: true },
    });

    const events: Array<{
      id: string;
      type: string;
      title: string;
      description: string;
      timestamp: Date;
      metadata?: Record<string, unknown>;
    }> = [];

    for (const order of recentOrders) {
      events.push({
        id: `order-${order.id}`,
        type: 'ORDER',
        title: `Order ${order.status.replace(/_/g, ' ')}`,
        description: `Order from ${order.order.buyer?.displayName ?? 'a buyer'} · ${order.totalMinorUnits.toString()} ${order.currency}`,
        timestamp: order.placedAt,
        metadata: { orderId: order.id, status: order.status },
      });
    }

    for (const product of recentProducts) {
      events.push({
        id: `product-${product.id}`,
        type: 'PRODUCT',
        title: `Product ${product.status.replace(/_/g, ' ')}`,
        description: product.name,
        timestamp: product.updatedAt,
        metadata: { productId: product.id, status: product.status },
      });
    }

    for (const record of verificationRecords) {
      events.push({
        id: `verification-${record.id}`,
        type: 'VERIFICATION',
        title: `Verification ${record.status.replace(/_/g, ' ')}`,
        description: record.notes ?? `Status updated to ${record.status.replace(/_/g, ' ')}`,
        timestamp: record.reviewedAt ?? record.submittedAt,
        metadata: { status: record.status },
      });
    }

    // Sort all events by timestamp descending
    events.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return {
      events: events.slice(0, 20).map((e) => ({ ...e, timestamp: e.timestamp.toISOString() })),
      seller: {
        verificationStatus: seller.verificationStatus,
        isActive: seller.isActive,
        businessName: seller.businessName,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Insights — aggregated performance data for the authenticated seller
  // -------------------------------------------------------------------------
  async getInsights(userId: string) {
    const seller = await this.resolveSellerProfile(userId);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 86400000);

    // Current 30-day period
    const [currentOrders, previousOrders, currentRevenue, previousRevenue, reviewCount] =
      await this.prisma.$transaction([
        this.prisma.sellerOrder.count({
          where: { sellerProfileId: seller.id, placedAt: { gte: thirtyDaysAgo } },
        }),
        this.prisma.sellerOrder.count({
          where: { sellerProfileId: seller.id, placedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
        }),
        this.prisma.sellerOrder.aggregate({
          where: { sellerProfileId: seller.id, placedAt: { gte: thirtyDaysAgo } },
          _sum: { subtotalMinorUnits: true },
        }),
        this.prisma.sellerOrder.aggregate({
          where: { sellerProfileId: seller.id, placedAt: { gte: sixtyDaysAgo, lt: thirtyDaysAgo } },
          _sum: { subtotalMinorUnits: true },
        }),
        this.prisma.review.count({
          where: { product: { sellerProfileId: seller.id } },
        }),
      ]);

    const currentRevMinor = currentRevenue._sum.subtotalMinorUnits ?? 0n;
    const previousRevMinor = previousRevenue._sum.subtotalMinorUnits ?? 0n;

    const revChangePct =
      previousRevMinor === 0n
        ? null
        : Number(((currentRevMinor - previousRevMinor) * 10000n) / previousRevMinor) / 100;

    const orderChangePct =
      previousOrders === 0
        ? null
        : ((currentOrders - previousOrders) / previousOrders) * 100;

    // Top category by revenue
    const topCategories = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        sellerOrder: { sellerProfileId: seller.id, placedAt: { gte: thirtyDaysAgo } },
      },
      _sum: { subtotalMinorUnits: true },
      orderBy: { _sum: { subtotalMinorUnits: 'desc' } },
      take: 5,
    });

    const productIds = topCategories.map((r) => r.productId);
    const productCategories = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, category: { select: { name: true } } },
    });

    const categoryMap = new Map(productCategories.map((p) => [p.id, p.category?.name ?? 'Uncategorized']));
    const salesByCategory: Record<string, bigint> = {};
    for (const row of topCategories) {
      const cat = categoryMap.get(row.productId) ?? 'Uncategorized';
      salesByCategory[cat] = (salesByCategory[cat] ?? 0n) + (row._sum.subtotalMinorUnits ?? 0n);
    }

    const salesByCategoryArr = Object.entries(salesByCategory)
      .map(([category, revenueMinorUnits]) => ({ category, revenueMinorUnits: revenueMinorUnits.toString() }))
      .sort((a, b) => Number(BigInt(b.revenueMinorUnits) - BigInt(a.revenueMinorUnits)));

    return {
      period: '30d',
      orders: {
        current: currentOrders,
        previous: previousOrders,
        changePct: orderChangePct !== null ? Math.round(orderChangePct * 100) / 100 : null,
      },
      revenue: {
        currentMinorUnits: currentRevMinor.toString(),
        previousMinorUnits: previousRevMinor.toString(),
        changePct: revChangePct !== null ? Math.round(revChangePct * 100) / 100 : null,
      },
      reviews: { total: reviewCount },
      salesByCategory: salesByCategoryArr,
      seller: {
        verificationStatus: seller.verificationStatus,
        businessName: seller.businessName,
      },
    };
  }

  // -------------------------------------------------------------------------
  // Readiness — business setup checklist computed from real DB state
  // -------------------------------------------------------------------------
  async getReadiness(userId: string) {
    const seller = await this.resolveSellerProfile(userId);

    const [productCount, documentCount, ledgerAccount] = await this.prisma.$transaction([
      this.prisma.product.count({ where: { sellerProfileId: seller.id } }),
      this.prisma.sellerDocument.count({ where: { sellerProfileId: seller.id } }),
      this.prisma.sellerLedgerAccount.findUnique({
        where: { sellerProfileId: seller.id },
        select: { id: true },
      }),
    ]);

    const profileComplete = !!(
      seller.businessName?.trim() &&
      seller.country?.trim() &&
      seller.description?.trim() &&
      seller.city?.trim()
    );

    const documentsSubmitted = documentCount > 0;
    const hasProducts = productCount > 0;
    const bankConnected = ledgerAccount !== null;

    const steps = [
      {
        key: 'profile',
        label: 'Complete business profile',
        done: profileComplete,
        url: '/dashboard/seller?section=Business+Profile',
      },
      {
        key: 'documents',
        label: 'Submit verification documents',
        done: documentsSubmitted,
        url: '/dashboard/seller?section=Verification',
      },
      {
        key: 'product',
        label: 'Add your first product',
        done: hasProducts,
        url: '/dashboard/seller?section=Products+%26+Catalog',
      },
      {
        key: 'bank',
        label: 'Connect bank account',
        done: bankConnected,
        url: '/dashboard/seller?section=Earnings+%26+Payments',
      },
    ];

    const doneCount = steps.filter((s) => s.done).length;
    const pct = Math.round((doneCount / steps.length) * 100);

    return {
      steps,
      doneCount,
      totalCount: steps.length,
      completionPct: pct,
      verificationStatus: seller.verificationStatus,
      isActive: seller.isActive,
    };
  }

  // -------------------------------------------------------------------------
  // Inventory summary
  // -------------------------------------------------------------------------
  async getInventorySummary(userId: string) {
    const seller = await this.resolveSellerProfile(userId);

    const inventoryItems = await this.prisma.inventory.findMany({
      where: { product: { sellerProfileId: seller.id } },
      select: {
        quantityOnHand: true,
        quantityReserved: true,
        reorderPoint: true,
        product: {
          select: {
            id: true,
            name: true,
            status: true,
            images: { where: { isPrimary: true }, take: 1, select: { url: true } },
          },
        },
      },
    });

    const lowStockItems = inventoryItems.filter(
      (inv) => inv.reorderPoint !== null && inv.quantityOnHand <= (inv.reorderPoint ?? 0),
    );

    const totalOnHand = inventoryItems.reduce((s, i) => s + i.quantityOnHand, 0);
    const totalReserved = inventoryItems.reduce((s, i) => s + i.quantityReserved, 0);

    return {
      totalProducts: inventoryItems.length,
      totalOnHand,
      totalReserved,
      totalAvailable: totalOnHand - totalReserved,
      lowStockCount: lowStockItems.length,
      items: inventoryItems.map((inv) => ({
        productId: inv.product.id,
        productName: inv.product.name,
        productStatus: inv.product.status,
        imageUrl: inv.product.images[0]?.url ?? null,
        quantityOnHand: inv.quantityOnHand,
        quantityReserved: inv.quantityReserved,
        quantityAvailable: inv.quantityOnHand - inv.quantityReserved,
        reorderPoint: inv.reorderPoint,
        isLowStock: inv.reorderPoint !== null && inv.quantityOnHand <= (inv.reorderPoint ?? 0),
      })),
    };
  }
}
