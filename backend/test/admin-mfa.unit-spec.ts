jest.mock('uuid', () => ({ v4: jest.fn(() => 'unit-test-uuid') }));
jest.mock('argon2', () => ({ hash: jest.fn(), verify: jest.fn().mockResolvedValue(true) }));

import * as argon2 from 'argon2';
import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { createTotpSecret, decryptMfaSecret, encryptMfaSecret, totpAt, verifyTotp } from '../src/auth/admin-mfa';
import { AuthService } from '../src/auth/auth.service';
import { EmailService } from '../src/email/email.service';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import { VerificationPolicyService } from '../src/common/verification/verification-policy.service';
import { configValidationSchema, configuration } from '../src/config/configuration';
import { PrismaService } from '../src/database/prisma.service';

const TEST_MFA_KEY = 'test-mfa-encryption-key-with-sufficient-length';
const TEST_SECRET = 'JBSWY3DPEHPK3PXP';

function makeConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

function baseEnv(overrides: Record<string, string | undefined> = {}) {
  const env: Record<string, string | undefined> = {
    NODE_ENV: 'development',
    FRONTEND_URL: 'http://localhost:8080',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/origin',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    CORS_ORIGINS: 'http://localhost:8080',
    S3_ENDPOINT: 'https://s3.example.com',
    S3_REGION: 'us-east-1',
    S3_BUCKET: 'bucket',
    S3_ACCESS_KEY_ID: 'key',
    S3_SECRET_ACCESS_KEY: 'secret',
    S3_PUBLIC_BASE_URL: 'https://cdn.example.com',
    RESEND_API_KEY: 'resend-key',
    EMAIL_FROM: 'noreply@example.com',
    CHAPA_SECRET_KEY: 'chapa-secret',
    CHAPA_PUBLIC_KEY: 'chapa-public',
    CHAPA_WEBHOOK_SECRET: 'chapa-webhook',
    ...overrides,
  };
  return Object.fromEntries(Object.entries(env).filter(([, value]) => value !== undefined));
}

describe('Administrator MFA', () => {
  it('generates and verifies time-based authenticator codes', () => {
    const secret = createTotpSecret();
    const now = 1_735_689_600_000;
    const code = totpAt(secret, now);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code, now)).toBe(true);
    expect(verifyTotp(secret, '000000', now + 120_000)).toBe(false);
  });

  it('encrypts MFA secrets at rest and rejects a wrong key', () => {
    const encrypted = encryptMfaSecret(TEST_SECRET, 'test encryption key');
    expect(encrypted).not.toContain(TEST_SECRET);
    expect(decryptMfaSecret(encrypted, 'test encryption key')).toBe(TEST_SECRET);
    expect(() => decryptMfaSecret(encrypted, 'wrong key')).toThrow();
  });
});

describe('Administrator MFA environment policy and login flow', () => {
  const prisma = {
    user: { findUnique: jest.fn(), update: jest.fn() },
    staffProfile: { findUnique: jest.fn() },
    userSession: { findUnique: jest.fn() },
    rolePermission: { findMany: jest.fn() },
  };
  const issueTokens = jest.fn().mockResolvedValue({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' });

  const adminUser = {
    id: 'admin-id',
    email: 'owner@origin.test',
    passwordHash: 'hashed-password',
    roles: [UserRole.SUPER_ADMIN],
    status: 'ACTIVE',
    emailVerified: true,
  };

  const enrolledStaff = {
    isActive: true,
    mfaEnabled: true,
    mfaSecretEncrypted: encryptMfaSecret(TEST_SECRET, TEST_MFA_KEY),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (argon2.verify as jest.Mock).mockResolvedValue(true);
    prisma.user.findUnique.mockResolvedValue(adminUser);
    prisma.staffProfile.findUnique.mockResolvedValue(enrolledStaff);
  });

  function buildAuthService(env: Record<string, unknown>) {
    const service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      makeConfig(env) as ConfigService<never>,
      { sendVerification: jest.fn(), sendPasswordReset: jest.fn(), sendPasswordChanged: jest.fn() } as unknown as EmailService,
    );
    (service as unknown as { issueTokens: typeof issueTokens }).issueTokens = issueTokens;
    return service;
  }

  describe('startup configuration validation', () => {
    it('fails validation when NODE_ENV=production and ADMIN_MFA_ENABLED=false', () => {
      const { error } = configValidationSchema.validate(
        baseEnv({ NODE_ENV: 'production', ADMIN_MFA_ENABLED: 'false' }),
        { allowUnknown: true },
      );
      expect(error).toBeDefined();
      expect(error?.message).toMatch(/ADMIN_MFA_ENABLED/);
    });

    it('defaults ADMIN_MFA_ENABLED to true in production and development', () => {
      const prod = configValidationSchema.validate(baseEnv({ NODE_ENV: 'production' }), { allowUnknown: true });
      expect(prod.error).toBeUndefined();
      expect(prod.value.ADMIN_MFA_ENABLED).toBe(true);

      const dev = configValidationSchema.validate(baseEnv({ NODE_ENV: 'development' }), { allowUnknown: true });
      expect(dev.error).toBeUndefined();
      expect(dev.value.ADMIN_MFA_ENABLED).toBe(true);
    });

    it('allows ADMIN_MFA_ENABLED=false in development', () => {
      const dev = configValidationSchema.validate(
        baseEnv({ NODE_ENV: 'development', ADMIN_MFA_ENABLED: 'false' }),
        { allowUnknown: true },
      );
      expect(dev.error).toBeUndefined();
      expect(dev.value.ADMIN_MFA_ENABLED).toBe(false);
    });

    it('throws from configuration() if production has ADMIN_MFA_ENABLED=false', () => {
      const prevNodeEnv = process.env.NODE_ENV;
      const prevMfa = process.env.ADMIN_MFA_ENABLED;
      process.env.NODE_ENV = 'production';
      process.env.ADMIN_MFA_ENABLED = 'false';
      try {
        expect(() => configuration()).toThrow(/ADMIN_MFA_ENABLED/);
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
        if (prevMfa === undefined) delete process.env.ADMIN_MFA_ENABLED;
        else process.env.ADMIN_MFA_ENABLED = prevMfa;
      }
    });

    it('fails AuthService startup if production has adminMfaEnabled=false', () => {
      expect(() =>
        buildAuthService({
          nodeEnv: 'production',
          'security.adminMfaEnabled': false,
          'security.adminMfaEncryptionKey': TEST_MFA_KEY,
        }),
      ).toThrow(/ADMIN_MFA_ENABLED/);
    });
  });

  describe('local development (ADMIN_MFA_ENABLED=false)', () => {
    it('allows administrator login without MFA code with valid credentials', async () => {
      const auth = buildAuthService({
        nodeEnv: 'development',
        'security.adminMfaEnabled': false,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      expect(auth.getAdminAuthConfig()).toEqual({ adminMfaEnabled: false });
      const result = await auth.login({ email: adminUser.email, password: 'correct-password' });
      expect(result).toEqual({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' });
      expect(issueTokens).toHaveBeenCalledTimes(1);
    });

    it('rejects administrator login with incorrect password', async () => {
      (argon2.verify as jest.Mock).mockResolvedValueOnce(false);
      const auth = buildAuthService({
        nodeEnv: 'development',
        'security.adminMfaEnabled': false,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      await expect(auth.login({ email: adminUser.email, password: 'wrong-password' })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(issueTokens).not.toHaveBeenCalled();
    });

    it('still enforces email verification and active staff profile checks', async () => {
      const auth = buildAuthService({
        nodeEnv: 'development',
        'security.adminMfaEnabled': false,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      prisma.user.findUnique.mockResolvedValueOnce({ ...adminUser, emailVerified: false });
      await expect(auth.login({ email: adminUser.email, password: 'correct-password' })).rejects.toMatchObject({
        response: { code: 'EMAIL_VERIFICATION_REQUIRED' },
      });

      prisma.staffProfile.findUnique.mockResolvedValueOnce({ ...enrolledStaff, isActive: false });
      await expect(auth.login({ email: adminUser.email, password: 'correct-password' })).rejects.toMatchObject({
        response: { code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET' },
      });
      expect(issueTokens).not.toHaveBeenCalled();
    });

    it('allows JWT strategy and verification policy without MFA when disabled while keeping active/verified checks', async () => {
      const devConfig = makeConfig({
        nodeEnv: 'development',
        'security.adminMfaEnabled': false,
        'jwt.accessSecret': 'a'.repeat(32),
      });
      const jwtStrategy = new JwtStrategy(devConfig as ConfigService<never>, prisma as unknown as PrismaService);
      prisma.user.findUnique.mockResolvedValueOnce({
        ...adminUser,
        staffProfile: { isActive: true, mfaEnabled: false, mfaSecretEncrypted: null },
      });
      prisma.userSession.findUnique.mockResolvedValueOnce({
        revokedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
      });

      const payload = await jwtStrategy.validate({
        sub: adminUser.id,
        email: adminUser.email,
        role: UserRole.SUPER_ADMIN,
        jti: 'session-jti',
      });
      expect(payload.role).toBe(UserRole.SUPER_ADMIN);

      const policy = new VerificationPolicyService(prisma as unknown as PrismaService, devConfig as ConfigService<never>);
      prisma.user.findUnique.mockResolvedValueOnce({
        emailVerified: true,
        roles: [UserRole.SUPER_ADMIN],
        staffProfile: { isActive: true, mfaEnabled: false, mfaSecretEncrypted: null },
      });
      await expect(policy.requireStaffVerifiedAndMfa(adminUser.id)).resolves.toBeUndefined();

      prisma.user.findUnique.mockResolvedValueOnce({
        emailVerified: true,
        roles: [UserRole.SUPER_ADMIN],
        staffProfile: { isActive: false, mfaEnabled: false, mfaSecretEncrypted: null },
      });
      await expect(policy.requireStaffVerifiedAndMfa(adminUser.id)).rejects.toMatchObject({
        response: { code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET' },
      });
    });
  });

  describe('production (ADMIN_MFA_ENABLED=true)', () => {
    it('rejects administrator login without MFA code', async () => {
      const auth = buildAuthService({
        nodeEnv: 'production',
        'security.adminMfaEnabled': true,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      expect(auth.getAdminAuthConfig()).toEqual({ adminMfaEnabled: true });
      await expect(auth.login({ email: adminUser.email, password: 'correct-password' })).rejects.toMatchObject({
        response: { code: 'MFA_REQUIRED' },
      });
      expect(issueTokens).not.toHaveBeenCalled();
    });

    it('accepts administrator login with a valid TOTP code', async () => {
      const auth = buildAuthService({
        nodeEnv: 'production',
        'security.adminMfaEnabled': true,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      const validCode = totpAt(TEST_SECRET);
      const result = await auth.login({
        email: adminUser.email,
        password: 'correct-password',
        mfaCode: validCode,
      });
      expect(result).toEqual({ accessToken: 'test-access-token', refreshToken: 'test-refresh-token' });
      expect(issueTokens).toHaveBeenCalledTimes(1);
    });

    it('rejects administrator login with an invalid TOTP code', async () => {
      const auth = buildAuthService({
        nodeEnv: 'production',
        'security.adminMfaEnabled': true,
        'security.adminMfaEncryptionKey': TEST_MFA_KEY,
      });

      const invalidCode = totpAt(TEST_SECRET, Date.now() + 180_000);
      await expect(
        auth.login({ email: adminUser.email, password: 'correct-password', mfaCode: invalidCode }),
      ).rejects.toMatchObject({
        response: { code: 'MFA_REQUIRED' },
      });
      expect(issueTokens).not.toHaveBeenCalled();
    });
  });

  describe('administrator authorization guards', () => {
    it('blocks unauthorized users from administrator APIs', async () => {
      const rolesReflector = { getAllAndOverride: jest.fn().mockReturnValue([UserRole.SUPER_ADMIN]) } as unknown as Reflector;
      const rolesGuard = new RolesGuard(rolesReflector);
      const buyerContext = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: () => ({ getRequest: () => ({ user: { sub: 'buyer-1', role: UserRole.BUYER } }) }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(buyerContext)).toThrow(ForbiddenException);

      const unauthContext = {
        getHandler: jest.fn(),
        getClass: jest.fn(),
        switchToHttp: () => ({ getRequest: () => ({}) }),
      } as unknown as ExecutionContext;
      expect(() => rolesGuard.canActivate(unauthContext)).toThrow(ForbiddenException);

      const permReflector = { getAllAndOverride: jest.fn().mockReturnValue(['staff:read']) } as unknown as Reflector;
      const permGuard = new PermissionsGuard(permReflector, prisma as unknown as PrismaService);
      prisma.rolePermission.findMany.mockResolvedValueOnce([]);
      prisma.staffProfile.findUnique.mockResolvedValueOnce(null);
      await expect(permGuard.canActivate(buyerContext)).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
