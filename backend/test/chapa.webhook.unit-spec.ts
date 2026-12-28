import { UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { ChapaWebhookController } from '../src/payments/webhooks/chapa-webhook.controller';

describe('Chapa v2 webhook signature handling', () => {
  const secret = 'synthetic-webhook-secret';
  const rawBody = Buffer.from('{ "webhook_type":"payment", "event":"payment.success" }');
  const paymentsService = { processWebhookEvent: jest.fn().mockResolvedValue(undefined) };
  const config = {
    get: jest.fn().mockReturnValue({ webhookAuthMode: 'hmac', webhookSecret: secret }),
  };
  const controller = new ChapaWebhookController(paymentsService as any, config as any);

  beforeEach(() => paymentsService.processWebhookEvent.mockClear());

  it('verifies x-chapa-signature over the exact raw bytes before processing', async () => {
    const signature = createHmac('sha256', secret).update(rawBody).digest('hex');
    await expect(controller.handleChapaWebhook(rawBody, { 'x-chapa-signature': signature }))
      .resolves.toEqual({ received: true });
    expect(paymentsService.processWebhookEvent).toHaveBeenCalledWith(rawBody, 'CHAPA', {
      webhook_type: 'payment', event: 'payment.success',
    });
  });

  it('rejects a signature calculated from reserialized JSON or the legacy header', async () => {
    const signatureForDifferentBytes = createHmac('sha256', secret)
      .update(Buffer.from('{"webhook_type":"payment","event":"payment.success"}')).digest('hex');
    await expect(controller.handleChapaWebhook(rawBody, { 'x-chapa-signature': signatureForDifferentBytes }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    await expect(controller.handleChapaWebhook(rawBody, { 'x-chapa-webhook-secret': signatureForDifferentBytes }))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(paymentsService.processWebhookEvent).not.toHaveBeenCalled();
  });
});
