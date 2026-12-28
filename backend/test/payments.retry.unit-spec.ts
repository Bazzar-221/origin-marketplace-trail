import { OrderStatus, PaymentProvider, PaymentStatus, UserRole } from '@prisma/client';
import { PaymentsService } from '../src/payments/payments.service';

describe('PaymentsService retries for an existing unpaid order', () => {
  it('returns the existing pending attempt for the same idempotency key', async () => {
    const existingPayment = {
      id: 'payment-1',
      orderId: 'order-1',
      provider: PaymentProvider.CHAPA,
      status: PaymentStatus.PENDING,
      checkoutUrl: 'https://checkout.chapa.global/existing-attempt',
    };
    const prisma: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'order-1', status: OrderStatus.PENDING_PAYMENT,
          buyer: { userId: 'buyer-1', country: 'Ethiopia' }, totalMinorUnits: 12000n, currency: 'ETB',
        }),
      },
      payment: {
        findUnique: jest.fn().mockResolvedValue(existingPayment),
        create: jest.fn(),
      },
    };
    const chapa = { initPayment: jest.fn(), verifyPayment: jest.fn() };
    const telebirr = { initPayment: jest.fn(), verifyPayment: jest.fn() };
    const config = { get: jest.fn().mockReturnValue('https://origin.example') };
    const verificationPolicy = { requireEmailVerified: jest.fn().mockResolvedValue(undefined) };
    const service = new PaymentsService(
      prisma,
      {} as any,
      chapa as any,
      telebirr as any,
      config as any,
      verificationPolicy as any,
    );

    await expect(service.initCheckout(
      'order-1', 'chapa', 'buyer@example.test', 'Buyer', '', 'retry-key-1',
      { sub: 'buyer-1', email: 'buyer@example.test', role: UserRole.BUYER, jti: 'test' },
    )).resolves.toEqual({
      checkoutUrl: existingPayment.checkoutUrl,
      paymentId: existingPayment.id,
    });
    expect(chapa.initPayment).not.toHaveBeenCalled();
    expect(prisma.payment.create).not.toHaveBeenCalled();
  });

  it('persists a unique Chapa reference before checkout and reuses it on retry', async () => {
    const saved = new Map<string, any>();
    const prisma: any = {
      order: {
        findUnique: jest.fn(async ({ where }: any) => ({
          id: where.id, status: OrderStatus.PENDING_PAYMENT,
          buyer: { userId: 'buyer-1', country: 'Ethiopia' },
          address: { country: 'United States' }, totalMinorUnits: 10000n, currency: 'ETB',
        })),
      },
      payment: {
        findUnique: jest.fn(async ({ where }: any) => saved.get(where.idempotencyKey) ?? null),
        create: jest.fn(async ({ data }: any) => {
          const row = { ...data, id: `payment-${saved.size + 1}`, checkoutUrl: null };
          saved.set(data.idempotencyKey, row);
          return row;
        }),
        update: jest.fn(async ({ where, data }: any) => {
          const row = [...saved.values()].find((candidate) => candidate.id === where.id);
          Object.assign(row, data);
          return row;
        }),
      },
    };
    const chapa = {
      listAvailablePaymentMethods: jest.fn().mockResolvedValue([{
        slug: 'test', name: 'test', canProcessPayments: true, canProcessDirectCharge: true,
        currency: 'ETB', countryCode: 'ET', isEnabled: true, minAmount: 100, maxAmount: 100000000,
      }]),
      initPayment: jest.fn()
        .mockRejectedValueOnce(new Error('temporary provider failure'))
        .mockResolvedValue({ checkoutUrl: 'https://checkout.chapa.global/attempt', providerReference: 'CHAPA-1' }),
    };
    const telebirr = { initPayment: jest.fn(), verifyPayment: jest.fn() };
    const config = {
      get: jest.fn((key: string) => key === 'frontendUrl'
        ? 'http://localhost:8080'
        : key === 'chapa.returnUrl'
          ? 'https://shop.example.test/checkout/payment-return'
          : undefined),
    };
    const verificationPolicy = { requireEmailVerified: jest.fn().mockResolvedValue(undefined) };
    const service = new PaymentsService(
      prisma, {} as any, chapa as any, telebirr as any, config as any, verificationPolicy as any,
    );
    const buyer = { sub: 'buyer-1', email: 'buyer@example.test', role: UserRole.BUYER, jti: 'test' };

    await expect(service.initCheckout(
      'cmy3fk8h0000mz1qaxr1mpqar', 'chapa', 'buyer@example.test', 'Buyer',
      'https://shop.example.test/orders/cmy3fk8h0000mz1qaxr1mpqar', 'stable-attempt-key', buyer, 'test',
    )).rejects.toThrow('temporary provider failure');
    const storedReference = saved.get('stable-attempt-key').internalReference;
    expect(storedReference).toMatch(/^OR[A-F0-9]{18}$/);
    expect(storedReference).toHaveLength(20);

    await expect(service.initCheckout(
      'cmy3fk8h0000mz1qaxr1mpqar', 'chapa', 'buyer@example.test', 'Buyer',
      'https://shop.example.test/orders/cmy3fk8h0000mz1qaxr1mpqar', 'stable-attempt-key', buyer, 'test',
    )).resolves.toEqual({ checkoutUrl: 'https://checkout.chapa.global/attempt', paymentId: 'payment-1' });
    expect(chapa.initPayment).toHaveBeenCalledTimes(2);
    expect(chapa.listAvailablePaymentMethods).toHaveBeenCalledWith('ET', 'ETB');
    expect(chapa.initPayment.mock.calls[0][0]).toEqual(expect.objectContaining({
      internalReference: storedReference, orderReference: 'cmy3fk8h0000mz1qaxr1mpqar',
      idempotencyKey: 'stable-attempt-key', amountMinorUnits: 10000n,
      returnUrl: 'https://shop.example.test/checkout/payment-return?orderId=cmy3fk8h0000mz1qaxr1mpqar&paymentId=payment-1',
      preferredPaymentMethods: ['test'],
    }));
    expect(chapa.initPayment.mock.calls[0][0].returnUrl).not.toContain('localhost');
    expect(chapa.initPayment.mock.calls[1][0]).toEqual(chapa.initPayment.mock.calls[0][0]);

    await service.initCheckout(
      'different-order-id-2', 'chapa', 'buyer@example.test', 'Buyer',
      'https://shop.example.test/orders/different-order-id-2', 'new-payment-attempt-key', buyer, 'test',
    );
    expect(saved.get('new-payment-attempt-key').internalReference).not.toBe(storedReference);
    expect(saved.get('new-payment-attempt-key').internalReference).toHaveLength(20);
  });
});
