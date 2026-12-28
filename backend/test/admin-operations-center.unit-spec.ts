import { AdminAnalyticsService } from '../src/admin/admin-analytics.service';
import { PrismaService } from '../src/database/prisma.service';

function delegate(rows: unknown[] = []) {
  return { findMany: jest.fn().mockResolvedValue(rows) };
}

function makeService(rows: Record<string, unknown[]> = {}) {
  const prisma = {
    sellerProfile: delegate(rows.sellers),
    businessProfile: delegate(rows.businesses),
    product: delegate(rows.products),
    shipment: delegate(rows.shipments),
    order: delegate(rows.orders),
    refund: delegate(rows.refunds),
    payout: delegate(rows.payouts),
    payment: delegate(rows.payments),
    paymentEvent: delegate(rows.events),
    supportTicket: delegate(rows.tickets),
    productCertification: delegate(rows.certifications),
  } as unknown as PrismaService;
  return { service: new AdminAnalyticsService(prisma), prisma };
}

describe('AdminAnalyticsService operations center', () => {
  it('limits live records to the caller permissions and returns an empty real-data queue', async () => {
    const { service, prisma } = makeService({
      sellers: [{ id: 'seller-1', businessName: 'Weaver Co', sellerType: 'INDIVIDUAL_ARTISAN', verificationStatus: 'PENDING', country: 'Ethiopia', createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-01') }],
    });

    const result = await service.operationsCenter({ page: 1, limit: 20, sortBy: 'priority', sortDir: 'asc' }, ['sellers.verify']);

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({ resourceId: 'seller-1', category: 'VERIFICATION', targetSection: 'sellers' });
    expect(result.summary.pendingVerifications).toBe(1);
    expect((prisma as unknown as { product: { findMany: jest.Mock } }).product.findMany).not.toHaveBeenCalled();
  });

  it('deduplicates shipments against order fulfillment tasks and paginates after priority sorting', async () => {
    const old = new Date(Date.now() - 10 * 86_400_000);
    const newer = new Date(Date.now() - 60_000);
    const { service } = makeService({
      shipments: [{ id: 'shipment-1', reference: 'S-1', status: 'IN_TRANSIT', destinationCountry: 'US', estimatedDelivery: old, createdAt: old, updatedAt: old, sellerOrder: { orderId: 'order-1' } }],
      orders: [
        { id: 'order-1', status: 'PROCESSING', placedAt: old, updatedAt: old },
        { id: 'order-2', status: 'PAID', placedAt: old, updatedAt: old },
        { id: 'order-3', status: 'READY_FOR_SHIPMENT', placedAt: newer, updatedAt: newer },
      ],
    });

    const result = await service.operationsCenter({ page: 1, limit: 1, sortBy: 'priority', sortDir: 'asc' }, ['logistics.manage', 'orders.read']);

    expect(result.total).toBe(3); // one delayed shipment plus two uncovered orders
    expect(result.totalPages).toBe(3);
    expect(result.summary.shipmentExceptions).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].type).toBe('DELAYED_SHIPMENT');
    expect(result.items[0].priority).toBe('HIGH');
  });

  it('filters by category, priority, status and search without changing unfiltered summary counts', async () => {
    const old = new Date(Date.now() - 9 * 86_400_000);
    const { service } = makeService({
      sellers: [{ id: 'seller-2', businessName: 'Highland Weavers', sellerType: 'ARTISAN_COOPERATIVE', verificationStatus: 'PENDING', country: 'Ethiopia', createdAt: old, updatedAt: old }],
      products: [{ id: 'product-1', name: 'Basket', status: 'PENDING_APPROVAL', createdAt: old, updatedAt: old, seller: { businessName: 'Highland Weavers' } }],
    });

    const result = await service.operationsCenter({ page: 1, limit: 20, sortBy: 'priority', sortDir: 'asc', category: 'VERIFICATION', priority: 'HIGH', status: 'PENDING', q: 'highland' }, ['sellers.verify', 'products.review']);

    expect(result.total).toBe(1);
    expect(result.items[0]).toMatchObject({ type: 'SELLER_VERIFICATION', priority: 'HIGH', status: 'PENDING' });
    expect(result.summary.totalOpenTasks).toBe(2);
    expect(result.summary.byCategory.VERIFICATION).toBe(1);
    expect(result.summary.byCategory.PRODUCT_REVIEW).toBe(1);
  });
});
