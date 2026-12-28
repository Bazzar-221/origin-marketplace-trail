import { OrderStatus, PaymentProvider, PaymentStatus, UserRole } from '@prisma/client';
import { PaymentsService } from '../src/payments/payments.service';

describe('PaymentsService ETB order snapshots', () => {
  const user: any = { sub: 'buyer-1', email: 'buyer@example.test', role: UserRole.BUYER, jti: 'test' };

  function makeService(chapa: any, prisma: any, ordersService: any = { markPaid: jest.fn().mockResolvedValue(undefined) }) {
    const verification = { requireEmailVerified: jest.fn().mockResolvedValue(undefined) };
    const config = { get: jest.fn((key: string) => key === 'chapa.returnUrl' ? 'https://shop.example.test/checkout/payment-return' : undefined) };
    return new PaymentsService(prisma, ordersService, chapa, {} as any, config as any, verification as any);
  }

  it('initializes Chapa with the saved ETB amount and the selected enabled Telebirr method', async () => {
    const prisma: any = {
      order: { findUnique: jest.fn().mockResolvedValue({
        id: 'order-1', status: OrderStatus.PENDING_PAYMENT, currency: 'ETB',
        totalMinorUnits: 322734n, buyer: { userId: user.sub, country: 'ET' }, address: { country: 'US' },
      }) },
      payment: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockImplementation(({ data }: any) => ({ ...data, id: 'payment-1' })),
        update: jest.fn().mockImplementation(({ data }: any) => ({ id: 'payment-1', ...data })),
      },
    };
    const chapa = {
      listAvailablePaymentMethods: jest.fn().mockResolvedValue([{ slug: 'telebirr', minAmount: 100, maxAmount: 1_000_000 }]),
      initPayment: jest.fn().mockResolvedValue({ checkoutUrl: 'https://checkout.chapa.global/test', providerReference: 'CH_TEST_1' }),
    };
    const service = makeService(chapa, prisma);

    await expect(service.initCheckout(
      'order-1', 'chapa', 'buyer@example.test', 'Buyer', '', 'attempt-etb-1', user, 'telebirr',
    )).resolves.toEqual({ checkoutUrl: 'https://checkout.chapa.global/test', paymentId: 'payment-1' });

    expect(chapa.listAvailablePaymentMethods).toHaveBeenCalledWith('ET', 'ETB');
    expect(chapa.initPayment).toHaveBeenCalledWith(expect.objectContaining({
      currency: 'ETB', amountMinorUnits: 322734n, preferredPaymentMethods: ['telebirr'],
    }));
    expect(prisma.payment.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      currency: 'ETB', amountMinorUnits: 322734n,
    }) }));
  });

  it('marks the order paid only after Chapa verifies saved reference, amount, and currency', async () => {
    const payment = {
      id: 'payment-1', orderId: 'order-1', provider: PaymentProvider.CHAPA,
      internalReference: 'OR123456789012345678', providerReference: 'CHAPA-REF',
      status: PaymentStatus.PENDING, amountMinorUnits: 322734n, currency: 'ETB',
    };
    const prisma: any = {
      payment: {
        findUnique: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const chapa = { verifyPayment: jest.fn().mockResolvedValue({
      status: 'SUCCEEDED', amountMinorUnits: 322734n, currency: 'ETB',
      providerReference: 'CHAPA-REF', merchantReference: 'OR123456789012345678',
    }) };
    const orders = { markPaid: jest.fn().mockResolvedValue(undefined) };
    const service = makeService(chapa, prisma, orders);

    await expect(service.verifyPayment('payment-1')).resolves.toEqual({ verified: true, status: PaymentStatus.SUCCEEDED });
    expect(chapa.verifyPayment).toHaveBeenCalledWith('OR123456789012345678');
    expect(orders.markPaid).toHaveBeenCalledWith('order-1');
  });

  it('does not mark the order paid when Chapa verification fails', async () => {
    const payment = {
      id: 'payment-1', orderId: 'order-1', provider: PaymentProvider.CHAPA,
      internalReference: 'OR123456789012345678', providerReference: 'CHAPA-REF',
      status: PaymentStatus.PENDING, amountMinorUnits: 322734n, currency: 'ETB',
    };
    const prisma: any = {
      payment: {
        findUnique: jest.fn().mockResolvedValue(payment),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const chapa = { verifyPayment: jest.fn().mockResolvedValue({
      status: 'FAILED', amountMinorUnits: 322734n, currency: 'ETB',
      providerReference: 'CHAPA-REF', merchantReference: 'OR123456789012345678',
    }) };
    const orders = { markPaid: jest.fn() };
    const service = makeService(chapa, prisma, orders);

    await expect(service.verifyPayment('payment-1')).resolves.toEqual({ verified: false, status: PaymentStatus.FAILED });
    expect(orders.markPaid).not.toHaveBeenCalled();
  });
});
