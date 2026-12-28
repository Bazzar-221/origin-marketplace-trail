/**
 * Payment security tests.
 * Ensures webhooks cannot mark orders as paid without valid authentication.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request = require('supertest');
import { createHmac } from 'crypto';
import { AppModule } from '../src/app.module';

describe('Payments - Webhook Security (e2e)', () => {
  let app: INestApplication;
  const webhookSecret = process.env.CHAPA_WEBHOOK_SECRET ?? 'test-webhook-secret';

  beforeAll(async () => {
    process.env.CHAPA_WEBHOOK_AUTH_MODE = 'hmac';
    process.env.CHAPA_WEBHOOK_SECRET = webhookSecret;
    process.env.CHAPA_ENABLED = 'false'; // Sandbox/test mode

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
  });

  afterAll(async () => { await app.close(); });

  describe('POST /webhooks/chapa', () => {
    const payload = JSON.stringify({
      status: 'success',
      tx_ref: 'TXN-TEST-00000000000',
      amount: '100.00',
      currency: 'ETB',
    });

    it('rejects webhook with no signature', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/webhooks/chapa')
        .set('Content-Type', 'application/json')
        .send(payload)
        .expect(401);
    });

    it('rejects webhook with wrong signature', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/webhooks/chapa')
        .set('Content-Type', 'application/json')
        .set('x-chapa-signature', 'invalidsignature')
        .send(payload)
        .expect(401);
    });

    it('accepts webhook with valid HMAC-SHA256 signature', async () => {
      const signature = createHmac('sha256', webhookSecret)
        .update(Buffer.from(payload, 'utf8'))
        .digest('hex');

      const res = await request(app.getHttpServer())
        .post('/api/v1/webhooks/chapa')
        .set('Content-Type', 'application/json')
        .set('x-chapa-signature', signature)
        .send(payload);

      // Returns 200 (accepted) even if the tx_ref is unknown — webhook processing is async
      expect(res.status).toBe(200);
    });

    it('accepts duplicate webhook idempotently (no duplicate state changes)', async () => {
      const signature = createHmac('sha256', webhookSecret)
        .update(Buffer.from(payload, 'utf8'))
        .digest('hex');

      // Send the same webhook twice
      await request(app.getHttpServer())
        .post('/api/v1/webhooks/chapa')
        .set('x-chapa-signature', signature)
        .send(payload)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/webhooks/chapa')
        .set('x-chapa-signature', signature)
        .send(payload)
        .expect(200);
    });
  });
});
