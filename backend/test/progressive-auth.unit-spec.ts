jest.mock('uuid', () => ({ v4: jest.fn(() => 'unit-test-uuid') }));
jest.mock('argon2', () => ({ hash: jest.fn(), verify: jest.fn().mockResolvedValue(true) }));

import * as argon2 from 'argon2';
import { AuthService } from '../src/auth/auth.service';
import { PrismaService } from '../src/database/prisma.service';
import { UserRole } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { encryptMfaSecret } from '../src/auth/admin-mfa';
import { EmailService } from '../src/email/email.service';

describe('progressive authentication policy', () => {
  const prisma = {
    user: { findUnique: jest.fn(), update: jest.fn() },
    staffProfile: { findUnique: jest.fn() },
  };
  const config = { get: jest.fn() };
  const auth = new AuthService(
    prisma as unknown as PrismaService,
    {} as JwtService,
    config as unknown as ConfigService,
    { sendVerification: jest.fn(), sendPasswordReset: jest.fn(), sendPasswordChanged: jest.fn() } as unknown as EmailService,
  );
  const issueTokens = jest.fn().mockResolvedValue({ accessToken: 'test-access-token' });

  beforeEach(() => {
    jest.clearAllMocks();
    (argon2.verify as jest.Mock).mockResolvedValue(true);
    (auth as any).issueTokens = issueTokens;
    prisma.user.findUnique.mockImplementation(async () => ({
      id: 'account-id', email: 'user@example.test', passwordHash: 'hashed',
      roles: [UserRole.BUYER], status: 'ACTIVE', emailVerified: false,
    }));
  });

  it.each([
    ['buyer', [UserRole.BUYER]],
    ['seller', [UserRole.SELLER]],
    ['artisan', [UserRole.SELLER]],
    ['wholesale buyer', [UserRole.BUYER]],
  ])('%s may sign in before email verification', async (_label, roles) => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'account-id', email: 'user@example.test', passwordHash: 'hashed',
      roles, status: 'ACTIVE', emailVerified: false,
    });
    const result = await auth.login({ email: 'user@example.test', password: 'password' });
    expect(result).toEqual({ accessToken: 'test-access-token' });
    expect(issueTokens).toHaveBeenCalledTimes(1);
    expect(prisma.staffProfile.findUnique).not.toHaveBeenCalled();
  });

  it('activates legacy pending ordinary accounts at successful sign-in', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'account-id', email: 'user@example.test', passwordHash: 'hashed',
      roles: [UserRole.BUYER], status: 'PENDING_VERIFICATION', emailVerified: false,
    });
    await auth.login({ email: 'user@example.test', password: 'password' });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'account-id' }, data: { status: 'ACTIVE' } });
    expect(issueTokens).toHaveBeenCalledTimes(1);
  });

  it('keeps administrator email verification and MFA mandatory', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'staff-id', email: 'staff@example.test', passwordHash: 'hashed',
      roles: [UserRole.SUPER_ADMIN], status: 'ACTIVE', emailVerified: false,
    });
    await expect(auth.login({ email: 'staff@example.test', password: 'password' })).rejects.toMatchObject({
      response: { code: 'EMAIL_VERIFICATION_REQUIRED' },
    });
    expect(issueTokens).not.toHaveBeenCalled();

    const key = 'test-mfa-encryption-key';
    config.get.mockImplementation((name: string) => {
      if (name === 'nodeEnv') return 'production';
      if (name === 'security.adminMfaEnabled') return true;
      if (name === 'security.adminMfaEncryptionKey') return key;
      return undefined;
    });
    prisma.user.findUnique.mockResolvedValueOnce({
      id: 'staff-id', email: 'staff@example.test', passwordHash: 'hashed',
      roles: [UserRole.SUPER_ADMIN], status: 'ACTIVE', emailVerified: true,
    });
    prisma.staffProfile.findUnique.mockResolvedValueOnce({
      isActive: true, mfaEnabled: true,
      mfaSecretEncrypted: encryptMfaSecret('JBSWY3DPEHPK3PXP', key),
    });
    await expect(auth.login({ email: 'staff@example.test', password: 'password' })).rejects.toMatchObject({
      response: { code: 'MFA_REQUIRED' },
    });
    expect(issueTokens).not.toHaveBeenCalled();
  });
});
