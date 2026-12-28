/**
 * Authentication end-to-end tests.
 * Uses an in-memory or test database — set TEST_DATABASE_URL in .env.test.
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request = require('supertest');
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database/prisma.service';

describe('Auth (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    await app.init();
    prisma = moduleFixture.get<PrismaService>(PrismaService);
  });

  afterAll(async () => {
    await app.close();
  });

  const buyerEmail = `buyer-${Date.now()}@test.example`;
  const buyerPassword = 'TestPassword123!';
  let buyerUserId: string;
  let accessToken: string;

  describe('POST /auth/register/buyer', () => {
    it('registers a new buyer successfully', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register/buyer')
        .send({
          displayName: 'Test Buyer',
          email: buyerEmail,
          password: buyerPassword,
          country: 'Ethiopia',
          buyerType: 'individual',
        })
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.userId).toBeDefined();
      buyerUserId = res.body.data.userId;
    });

    it('rejects duplicate email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register/buyer')
        .send({
          displayName: 'Duplicate',
          email: buyerEmail,
          password: buyerPassword,
          country: 'Ethiopia',
          buyerType: 'individual',
        })
        .expect(409);
    });

    it('rejects weak password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register/buyer')
        .send({
          displayName: 'Test',
          email: 'other@test.example',
          password: 'short',
          country: 'Ethiopia',
          buyerType: 'individual',
        })
        .expect(400);
    });

    it('rejects invalid email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register/buyer')
        .send({
          displayName: 'Test',
          email: 'not-an-email',
          password: buyerPassword,
          country: 'Ethiopia',
          buyerType: 'individual',
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('allows a buyer to sign in while email verification is pending', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: buyerEmail, password: buyerPassword })
        .expect(200);
      expect(res.body.data.accessToken).toBeDefined();
      accessToken = res.body.data.accessToken;
      const user = await prisma.user.findUnique({ where: { id: buyerUserId } });
      expect(user?.emailVerified).toBe(false);
      expect(user?.status).toBe('ACTIVE');
    });

    it('rejects wrong password', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: buyerEmail, password: 'WrongPassword!' })
        .expect(401);
    });

    it('rejects unknown email', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@test.example', password: buyerPassword })
        .expect(401);
    });

    it('continues issuing tokens after email verification', async () => {
      // Directly mark email as verified in test DB
      if (!buyerUserId) return;
      await prisma.user.update({
        where: { id: buyerUserId },
        data: { emailVerified: true, status: 'ACTIVE' },
      });

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: buyerEmail, password: buyerPassword })
        .expect(200);

      expect(res.body.data.accessToken).toBeDefined();
      expect(res.body.data.refreshToken).toBeDefined();
      expect(res.body.data.tokenType).toBe('Bearer');
      accessToken = res.body.data.accessToken;
    });
  });

  describe('GET /auth/me', () => {
    it('returns identity for authenticated user', async () => {
      if (!accessToken) return;
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body.data.email).toBe(buyerEmail);
      expect(res.body.data.role).toBe('BUYER');
    });

    it('rejects unauthenticated request', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('successfully logs out and revokes session', async () => {
      if (!accessToken) return;
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);

      // Token should now be rejected
      await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('always returns success (prevents user enumeration)', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'unknown@test.example' })
        .expect(200);
      expect(res.body.success).toBe(true);
    });
  });
});
