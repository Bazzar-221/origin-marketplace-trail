import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { OrdersService } from '../src/orders/orders.service';

describe('OrdersService currency checkout', () => {
  const buyer = { id: 'buyer-1', userId: 'user-1' };
  const item = {
    id: 'cart-item-1', quantity: 1,
    product: {
      id: 'product-1', name: 'Woven basket', status: 'ACTIVE', moq: 1,
      wholesalePriceMinorUnits: 2000n, priceCurrency: 'USD', sellerProfileId: 'seller-1',
      seller: { isActive: true, verificationStatus: 'APPROVED', commissionRateBps: 1500, businessName: 'Maker House' },
      inventory: { quantityOnHand: 10, quantityReserved: 0 },
    },
  };
  const user: any = { sub: 'user-1', role: 'BUYER', email: 'buyer@example.test' };

  function setup() {
    const tx = {
      order: { create: jest.fn().mockResolvedValue({ id: 'order-1' }) },
      sellerOrder: { create: jest.fn().mockResolvedValue({ id: 'seller-order-1' }) },
      orderItem: { create: jest.fn().mockResolvedValue({ id: 'order-item-1' }) },
      sellerLedgerAccount: { upsert: jest.fn().mockResolvedValue({}) },
      cartItem: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const orderRecord = {
      id: 'order-1', buyerProfileId: buyer.id, status: 'PENDING_PAYMENT', currency: 'ETB',
      subtotalMinorUnits: 322734n, totalMinorUnits: 322734n, sellerOrders: [], address: null,
    };
    const prisma: any = {
      buyerProfile: { findUnique: jest.fn().mockResolvedValue(buyer) },
      userAddress: { findFirst: jest.fn().mockResolvedValue({ id: 'address-1' }) },
      cart: { findFirst: jest.fn().mockResolvedValue({ id: 'cart-1', items: [item] }) },
      order: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockImplementation(({ where }: any) =>
          where.checkoutQuoteId ? null : orderRecord),
      },
      $transaction: jest.fn(async (callback: any) => callback(tx)),
    };
    const inventory = { reserveStock: jest.fn().mockResolvedValue(undefined) };
    const verification = { requireEmailVerified: jest.fn().mockResolvedValue(undefined) };
    const email = { sendOrderConfirmation: jest.fn().mockResolvedValue(undefined) };
    const currency = { getRate: jest.fn().mockResolvedValue({
      exchangeRate: 161.3669, source: 'ExchangeRate-API', lastUpdated: '2026-12-26T00:00:00.000Z',
    }) };
    const config = { get: jest.fn().mockReturnValue('test-signing-secret') };
    const service = new OrdersService(prisma, inventory as any, verification as any, email as any, currency as any, config as any);
    return { service, prisma, tx, currency, inventory };
  }

  it('creates a server quote with exact ETB minor units and uses it for immutable order and item snapshots', async () => {
    const { service, prisma, tx, currency } = setup();
    const quote = await service.createCheckoutQuote(user, 'ETB', 'address-1');
    expect(quote).toMatchObject({
      originalSubtotal: '20.00', convertedSubtotal: '3227.34', finalAmount: '3227.34',
      finalAmountMinorUnits: '322734', exchangeRate: 161.3669,
      exchangeRateProvider: 'ExchangeRate-API',
    });
    expect(currency.getRate).toHaveBeenCalledWith('USD', 'ETB', true);

    await service.createFromCart(user, 'address-1', 'ETB', quote.quoteToken);
    const orderData = tx.order.create.mock.calls[0][0].data;
    expect(orderData).toMatchObject({
      checkoutQuoteId: expect.any(String), currency: 'ETB', originalCurrency: 'USD',
      transactionCurrency: 'ETB', originalSubtotal: '20.00', convertedSubtotal: '3227.34',
      exchangeRate: '161.3669', exchangeRateProvider: 'ExchangeRate-API',
      totalMinorUnits: 322734n, finalAmount: '3227.34',
    });
    expect(tx.orderItem.create.mock.calls[0][0].data).toMatchObject({
      originalCurrency: 'USD', transactionCurrency: 'ETB', originalUnitPrice: '20.00',
      transactionUnitPrice: '3227.34', originalSubtotal: '20.00', transactionSubtotal: '3227.34',
    });
    expect(prisma.cart.findFirst).toHaveBeenCalledTimes(2);
  });

  it('rejects a quote from another authenticated buyer', async () => {
    const { service } = setup();
    const quote = await service.createCheckoutQuote(user, 'ETB', 'address-1');
    await expect(service.createFromCart({ ...user, sub: 'other-user' }, 'address-1', 'ETB', quote.quoteToken))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('returns an order already created from the same quote instead of creating it twice', async () => {
    const { service, prisma } = setup();
    const quote = await service.createCheckoutQuote(user, 'ETB', 'address-1');
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1', buyerProfileId: buyer.id, status: 'PENDING_PAYMENT',
      sellerOrders: [], address: null,
    });

    await service.createFromCart(user, 'address-1', 'ETB', quote.quoteToken);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('blocks ETB quotes until the snapshot columns exist in the database', async () => {
    const { service, prisma } = setup();
    prisma.order.findFirst.mockRejectedValue(new Error('column exchangeRate does not exist'));
    await expect(service.createCheckoutQuote(user, 'ETB', 'address-1')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
