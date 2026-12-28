import { configuration } from '../src/config/configuration';

describe('Chapa environment configuration', () => {
  it('maps CHAPA_RETURN_URL to the server-side chapa.returnUrl setting', () => {
    const original = process.env.CHAPA_RETURN_URL;
    process.env.CHAPA_RETURN_URL = 'https://checkout.example.test/checkout/payment-return';
    try {
      expect(configuration().chapa.returnUrl).toBe('https://checkout.example.test/checkout/payment-return');
    } finally {
      if (original === undefined) delete process.env.CHAPA_RETURN_URL;
      else process.env.CHAPA_RETURN_URL = original;
    }
  });
});
