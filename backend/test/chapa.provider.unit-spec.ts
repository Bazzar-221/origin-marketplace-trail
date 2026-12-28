import { BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import axios from 'axios';
import { ChapaProvider } from '../src/payments/providers/chapa.provider';

describe('ChapaProvider API v2 configuration and diagnostics', () => {
  const http = { post: jest.fn(), get: jest.fn() };

  function makeProvider(secretKey = 'CHAPA_TEST_PRIVATE_SYNTHETIC', baseUrl = 'https://api.chapa.global/v2') {
    jest.spyOn(axios, 'create').mockReturnValue(http as any);
    const config = {
      get: jest.fn().mockReturnValue({ enabled: true, secretKey, baseUrl }),
    };
    return new ChapaProvider(config as any);
  }

  beforeEach(() => {
    http.post.mockReset();
    http.get.mockReset();
  });

  afterEach(() => jest.restoreAllMocks());

  it('rejects a legacy key rather than sending it to the v2 endpoint', async () => {
    const provider = makeProvider('CHASECK_TEST-SYNTHETIC');
    await expect(provider.initPayment({} as any)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('rejects a mismatched API base URL during construction', () => {
    expect(() => makeProvider('CHAPA_TEST_PRIVATE_SYNTHETIC', 'https://api.chapa.co/v2'))
      .toThrow('CHAPA_BASE_URL must be https://api.chapa.global/v2');
  });

  it('sends a failed request to the exact v2 endpoint and logs safe HTTP 400 diagnostics', async () => {
    const provider = makeProvider();
    const error = Object.assign(new Error('Request failed with status code 400'), {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      response: {
        status: 400,
        data: {
          message: 'merchant_reference is too long',
          request_context: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyIn0.signature',
          customer: { email: 'buyer@example.test' },
        },
      },
    });
    http.post.mockRejectedValue(error);
    const loggerSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const input = {
      internalReference: 'OR123456789012345678',
      orderReference: 'cmy3fk8h0000mz1qaxr1mpqar',
      idempotencyKey: 'stable-operation-key',
      amountMinorUnits: 12345n,
      currency: 'ETB',
      customerEmail: 'buyer@example.test',
      customerName: 'Aster Buyer',
      returnUrl: 'https://origin.example/orders/123',
      callbackUrl: 'https://origin.example/webhooks/chapa',
      description: 'ORIGIN order 123',
    };

    await expect(provider.initPayment(input)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(http.post).toHaveBeenCalledWith('/payments/hosted', expect.objectContaining({
      amount: 12345,
      merchant_reference: 'OR123456789012345678',
      meta: { order_id: 'cmy3fk8h0000mz1qaxr1mpqar' },
      customer: { first_name: 'Aster', last_name: 'Buyer', email: 'buyer@example.test' },
    }), { headers: { 'Idempotency-Key': 'stable-operation-key' } });
    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"method":"POST"'));
    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('https://api.chapa.global/v2/payments/hosted'));
    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"status":400'));
    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('merchant_reference is too long'));
    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('ERR_BAD_REQUEST'));
    const loggedDiagnostic = String(loggerSpy.mock.calls[0]?.[0]);
    expect(loggedDiagnostic).toContain('[REDACTED]');
    expect(loggedDiagnostic).toContain('[REDACTED_JWT]');
    expect(loggedDiagnostic).not.toContain('buyer@example.test');
    expect(loggedDiagnostic).not.toContain('eyJhbGciOiJIUzI1NiJ9');
  });

  it('records a 401 response for a syntactically valid but invalid test credential', async () => {
    const provider = makeProvider('CHAPA_TEST_INVALID_SYNTHETIC');
    http.post.mockRejectedValue(Object.assign(new Error('Unauthorized'), {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      response: { status: 401, data: { message: 'Invalid API key or User does not exist' } },
    }));
    const loggerSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(provider.initPayment({
      internalReference: 'OR123456789012345678', idempotencyKey: 'attempt-401',
      orderReference: 'order-401',
      amountMinorUnits: 12000n, currency: 'ETB', customerEmail: 'buyer@example.test',
      customerName: 'Aster Buyer', returnUrl: 'https://origin.example/orders/123',
      callbackUrl: '', description: 'ORIGIN order 123',
    })).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(loggerSpy).toHaveBeenCalledWith(expect.stringContaining('"status":401'));
    expect(http.post).toHaveBeenCalledWith('/payments/hosted', expect.any(Object), {
      headers: { 'Idempotency-Key': 'attempt-401' },
    });
  });

  it('enforces the 20 character merchant reference limit and public HTTPS return URL', async () => {
    const provider = makeProvider();
    const base = {
      internalReference: 'OR123456789012345678', orderReference: 'order-1',
      idempotencyKey: 'attempt-1', amountMinorUnits: 10000n, currency: 'ETB',
      customerEmail: 'buyer@example.test', customerName: 'Buyer',
      returnUrl: 'https://shop.example.test/orders/order-1', callbackUrl: '', description: 'Order',
    };
    await expect(provider.initPayment({ ...base, internalReference: 'X'.repeat(21) }))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(provider.initPayment({ ...base, returnUrl: 'http://localhost:8080/orders/order-1' }))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(provider.initPayment({ ...base, returnUrl: 'https://127.0.0.1/orders/order-1' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('sends ETB integer cents and returns the hosted checkout URL from a successful response', async () => {
    const provider = makeProvider();
    const debugSpy = jest.spyOn(Logger.prototype, 'debug').mockImplementation(() => undefined);
    http.post.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: { checkout_url: 'https://checkout.chapa.global/CH_TEST_123' },
      },
    });
    await expect(provider.initPayment({
      internalReference: 'OR123456789012345678', orderReference: 'cmy3fk8h0000mz1qaxr1mpqar',
      idempotencyKey: 'attempt-100-etb', amountMinorUnits: 322734n, currency: 'ETB',
      customerEmail: 'buyer@example.test', customerName: 'Aster Buyer',
      returnUrl: 'https://shop.example.test/orders/cmy3fk8h0000mz1qaxr1mpqar',
      preferredPaymentMethods: ['telebirr'],
      callbackUrl: '', description: 'ORIGIN order',
    })).resolves.toEqual({
      checkoutUrl: 'https://checkout.chapa.global/CH_TEST_123',
      providerReference: 'CH_TEST_123',
    });
    expect(http.post).toHaveBeenCalledWith('/payments/hosted', expect.objectContaining({
      amount: 322734,
      currency: 'ETB',
      merchant_reference: 'OR123456789012345678',
      return_url: 'https://shop.example.test/orders/cmy3fk8h0000mz1qaxr1mpqar',
      preferred_payment_methods: ['telebirr'],
      meta: { order_id: 'cmy3fk8h0000mz1qaxr1mpqar' },
      customization: { title: 'ORIGIN Marketplace', description: 'ORIGIN order' },
    }), { headers: { 'Idempotency-Key': 'attempt-100-etb' } });
    const hostedPayload = http.post.mock.calls[0][1];
    expect(hostedPayload).not.toHaveProperty('callback_url');
    expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining('"callbackUrlIncluded":false'));
    expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining('"protocol":"https:"'));
    expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining('"hostname":"shop.example.test"'));
    expect(debugSpy).toHaveBeenCalledWith(expect.stringContaining('"merchantReferenceWithinLimit":true'));
  });

  it('returns only methods enabled for the requested country and currency', async () => {
    const provider = makeProvider();
    http.get.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: [
          {
            name: 'Test Bank Payment', slug: 'test',
            can_process_payments: true, can_process_direct_charge: true,
            supported_currencies: { ETB: { default_min: 100, default_max: 100000000, countries: {
              ET: { is_enabled: true, min_amount: 100, max_amount: 100000000 },
              UG: { is_enabled: false, min_amount: 100, max_amount: 100000000 },
            } } },
          },
          {
            name: 'Visa', slug: 'visa', can_process_payments: false, can_process_direct_charge: false,
            supported_currencies: { ETB: { countries: { ET: { is_enabled: true, min_amount: 100, max_amount: 100000000 } } } },
          },
        ],
      },
    });

    await expect(provider.listAvailablePaymentMethods('ET', 'ETB')).resolves.toEqual([{
      name: 'Test Bank Payment', slug: 'test', canProcessPayments: true,
      canProcessDirectCharge: true, currency: 'ETB', countryCode: 'ET', isEnabled: true,
      minAmount: 100, maxAmount: 100000000,
    }]);
    expect(http.get).toHaveBeenCalledWith('/payments/methods');
    await expect(provider.listAvailablePaymentMethods('UG', 'ETB')).resolves.toEqual([]);
  });

  it('reports exclusions and includes international card methods only when Chapa enables them', async () => {
    const provider = makeProvider();
    http.get.mockResolvedValue({ status: 200, data: { status: 'success', data: [
      { name: 'Visa', slug: 'visa', can_process_payments: true, can_process_direct_charge: true,
        supported_currencies: { USD: { default_min: 100, default_max: 1000000, countries: {
          US: { is_enabled: true, min_amount: 100, max_amount: 1000000 },
          GB: { is_enabled: false, min_amount: 100, max_amount: 1000000 },
        } } } },
      { name: 'Test Bank Payment', slug: 'test', can_process_payments: true,
        supported_currencies: { ETB: { countries: { ET: { is_enabled: true, min_amount: 100, max_amount: 1000000 } } } } },
    ] } });

    await expect(provider.inspectPaymentMethods('US', 'USD', 500)).resolves.toEqual({
      enabledMethods: ['visa'],
      matchingMethods: [expect.objectContaining({ slug: 'visa', countryCode: 'US', currency: 'USD' })],
      excludedMethods: ['test'],
      exclusionReasons: [{ method: 'test', reasons: ['currency_not_supported', 'country_not_supported_for_currency'] }],
    });
    await expect(provider.listAvailablePaymentMethods('GB', 'USD')).resolves.toEqual([]);
    await expect(provider.listAvailablePaymentMethods('ET', 'USD')).resolves.toEqual([]);
    await expect(provider.inspectPaymentMethods('ET', 'EUR')).resolves.toEqual({
      enabledMethods: [], matchingMethods: [], excludedMethods: ['visa', 'test'],
      exclusionReasons: [
        { method: 'visa', reasons: ['currency_not_supported', 'country_not_supported_for_currency'] },
        { method: 'test', reasons: ['currency_not_supported', 'country_not_supported_for_currency'] },
      ],
    });
  });

  it('omits return_url when no public HTTPS frontend is configured', async () => {
    const provider = makeProvider();
    http.post.mockResolvedValue({ status: 200, data: { status: 'success', data: {
      checkout_url: 'https://checkout.chapa.global/CH_TEST_OMIT_RETURN',
    } } });
    await provider.initPayment({
      internalReference: 'OR123456789012345678', orderReference: 'order-local',
      idempotencyKey: 'attempt-local', amountMinorUnits: 10000n, currency: 'ETB',
      customerEmail: 'buyer@example.test', customerName: 'Buyer',
      description: 'Order',
    });
    expect(http.post.mock.calls[0][1]).not.toHaveProperty('return_url');
    expect(http.post.mock.calls[0][1]).not.toHaveProperty('callback_url');
  });

  it('parses a non-success v2 verification without treating it as paid', async () => {
    const provider = makeProvider();
    http.get.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: {
          status: 'PENDING',
          amount: 12345,
          currency: 'ETB',
          merchant_reference: 'OR123456789012345678',
        },
      },
    });

    await expect(provider.verifyPayment('OR123456789012345678')).resolves.toEqual(expect.objectContaining({
      status: 'PENDING',
      amountMinorUnits: 12345n,
      currency: 'ETB',
      merchantReference: 'OR123456789012345678',
    }));
    expect(http.get).toHaveBeenCalledWith('/payments/OR123456789012345678/verify');
  });
});
