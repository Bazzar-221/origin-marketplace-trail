import {
  Injectable, ConflictException, UnauthorizedException,
  BadRequestException, NotFoundException, ForbiddenException, HttpException, HttpStatus,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../email/email.service';
import { RegisterBuyerDto, RegisterSupplierDto, RegisterWholesaleDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { generateToken, sha256Hex } from '../common/utilities/crypto';
import { AppConfig, assertAdminMfaStartupConfig, isAdminMfaEnabled } from '../config/configuration';
import { BuyerType, Prisma, SellerType, UserRole } from '@prisma/client';
import type { SignOptions } from 'jsonwebtoken';
import { decryptMfaSecret, verifyTotp } from './admin-mfa';
import { createTotpSecret, encryptMfaSecret } from './admin-mfa';
import { timingSafeEqual } from 'crypto';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 65536,  // 64 MiB
  timeCost: 3,
  parallelism: 4,
};

type RegistrationResult = {
  userId: string;
  verificationRequired: true;
  verificationEmailSent: boolean;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<AppConfig>,
    private readonly emailService: EmailService,
  ) {
    const adminMfaEnabled = assertAdminMfaStartupConfig(this.config);
    if (adminMfaEnabled) {
      this.logger.log('Administrator MFA verification is ENABLED.');
    } else {
      this.logger.warn('Administrator MFA verification is DISABLED (ADMIN_MFA_ENABLED=false; non-production only).');
    }
    const bootstrapEnabled = !!this.config.get('security.adminMfaBootstrapToken', { infer: true });
    if (bootstrapEnabled) {
      this.logger.log('Administrator MFA bootstrap is ENABLED on this deployment.');
    } else {
      this.logger.warn('Administrator MFA bootstrap is disabled (ADMIN_MFA_BOOTSTRAP_TOKEN not set).');
    }
  }

  getAdminAuthConfig(): { adminMfaEnabled: boolean } {
    return { adminMfaEnabled: isAdminMfaEnabled(this.config) };
  }

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------

  async registerBuyer(dto: RegisterBuyerDto, _ipAddress?: string): Promise<RegistrationResult> {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);
    const verification = this.newEmailVerification();

    const user = await this.createRegistrationUser({
        email: dto.email,
        passwordHash,
        roles: [UserRole.BUYER],
        status: 'ACTIVE',
        buyerProfile: {
          create: {
            displayName: dto.displayName,
            phone: dto.phone,
            country: dto.country,
            buyerType: dto.buyerType === 'business' ? BuyerType.BUSINESS : BuyerType.INDIVIDUAL,
          },
        },
        emailVerifications: { create: verification.record },
    });

    const verificationEmailSent = await this.sendEmailVerification(user.email, verification.rawToken);
    this.logger.log(`Buyer registered: ${user.id}`);
    return { userId: user.id, verificationRequired: true, verificationEmailSent };
  }

  async registerSupplier(dto: RegisterSupplierDto, _ipAddress?: string): Promise<RegistrationResult> {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);

    const commissionBps = this.config.get<number>('platform.defaultCommissionBps', { infer: true }) ?? 1500;

    const sellerType: SellerType = {
      artisan: SellerType.INDIVIDUAL_ARTISAN,
      cooperative: SellerType.ARTISAN_COOPERATIVE,
      manufacturer: SellerType.MANUFACTURER,
      brand: SellerType.BRAND,
      enterprise: SellerType.WHOLESALER,
    }[dto.businessType] ?? SellerType.BRAND;
    const verification = this.newEmailVerification();

    const user = await this.createRegistrationUser({
        email: dto.email,
        passwordHash,
        roles: [UserRole.SELLER],
        status: 'ACTIVE',
        sellerProfile: {
          create: {
            sellerType,
            businessName: dto.businessName,
            country: dto.country,
            phone: dto.phone,
            commissionRateBps: commissionBps,
            isActive: false,
          },
        },
        emailVerifications: { create: verification.record },
    });

    const verificationEmailSent = await this.sendEmailVerification(user.email, verification.rawToken);
    this.logger.log(`Supplier registered: ${user.id}`);
    return { userId: user.id, verificationRequired: true, verificationEmailSent };
  }

  async registerWholesale(dto: RegisterWholesaleDto): Promise<RegistrationResult> {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);
    const verification = this.newEmailVerification();
    const user = await this.createRegistrationUser({
        email: dto.email,
        passwordHash,
        roles: [UserRole.BUYER],
        status: 'ACTIVE',
        buyerProfile: {
          create: {
            displayName: dto.displayName,
            phone: dto.phone,
            country: dto.country,
            buyerType: BuyerType.BUSINESS,
            businessProfile: {
              create: {
                businessName: dto.businessName,
                businessType: dto.businessType,
                registrationNumber: dto.registrationNumber,
                streetAddress: dto.streetAddress,
                city: dto.city,
                region: dto.region,
                postalCode: dto.postalCode,
                country: dto.country,
                website: dto.website,
                description: dto.description,
                productCategories: dto.productCategories,
                expectedVolume: dto.expectedVolume,
                targetCountries: dto.targetCountries,
                termsAcceptedAt: new Date(dto.termsAcceptedAt),
                privacyAcceptedAt: new Date(dto.privacyAcceptedAt),
              },
            },
          },
        },
        emailVerifications: { create: verification.record },
    });
    const verificationEmailSent = await this.sendEmailVerification(user.email, verification.rawToken);
    this.logger.log(`Wholesale buyer registered: ${user.id}`);
    return { userId: user.id, verificationRequired: true, verificationEmailSent };
  }

  // ---------------------------------------------------------------------------
  // Login / Token issuance
  // ---------------------------------------------------------------------------

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // Use constant-time comparison to prevent timing attacks
    if (!user) {
      await argon2.hash('dummy-to-prevent-timing-attack', ARGON2_OPTIONS);
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await argon2.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException({ code: 'ACCOUNT_SUSPENDED', message: 'Your account has been suspended. Contact support.' });
    }
    if (user.status === 'CLOSED') {
      throw new ForbiddenException({ code: 'ACCOUNT_CLOSED', message: 'This account is closed.' });
    }
    const adminRole = user.roles.find((role) => role !== UserRole.BUYER && role !== UserRole.SELLER);
    if (adminRole) {
      if (!user.emailVerified) {
        throw new ForbiddenException({ code: 'EMAIL_VERIFICATION_REQUIRED', message: 'Verify your administrator email before signing in.' });
      }
      const staff = await this.prisma.staffProfile.findUnique({
        where: { userId: user.id },
        select: { isActive: true, mfaEnabled: true, mfaSecretEncrypted: true },
      });
      if (!staff?.isActive) {
        throw new ForbiddenException({ code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET', message: 'Administrator access requires an active staff account.' });
      }
      if (isAdminMfaEnabled(this.config)) {
        if (!staff.mfaEnabled || !staff.mfaSecretEncrypted) {
          throw new ForbiddenException({ code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET', message: 'Administrator access requires an active staff account and enrolled MFA.' });
        }
        const key = this.config.get('security.adminMfaEncryptionKey', { infer: true }) as string;
        let secret: string;
        try {
          secret = decryptMfaSecret(staff.mfaSecretEncrypted, key);
        } catch {
          throw new ForbiddenException({ code: 'MFA_CONFIGURATION_ERROR', message: 'Administrator MFA credentials are unavailable. Contact the platform owner.' });
        }
        if (!dto.mfaCode || !verifyTotp(secret, dto.mfaCode)) {
          throw new UnauthorizedException({ code: 'MFA_REQUIRED', message: 'A valid administrator MFA code is required.' });
        }
      }
    }

    // Older registrations may still be pending solely because their email was
    // unverified. Ordinary buyer/seller users may now use the marketplace in
    // that state; account suspension and closure checks above remain enforced.
    if (user.status === 'PENDING_VERIFICATION' && !adminRole) {
      await this.prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE' } });
    }

    const tokens = await this.issueTokens(user.id, user.email, adminRole ?? this.primaryRole(user.roles), ipAddress, userAgent);
    return tokens;
  }

  async updateCredentials(
    userId: string,
    jti: string,
    input: { currentPassword: string; email?: string; password?: string },
    ipAddress?: string,
    userAgent?: string,
  ) {
    if (!input.email && !input.password) throw new BadRequestException('Provide an email or password change.');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || !(await argon2.verify(user.passwordHash, input.currentPassword))) {
      throw new UnauthorizedException('Current password is incorrect.');
    }
    const nextEmail = input.email?.trim().toLowerCase();
    const emailChanged = !!nextEmail && nextEmail !== user.email;
    if (emailChanged) await this.assertEmailAvailable(nextEmail!);
    const passwordHash = input.password ? await argon2.hash(input.password, ARGON2_OPTIONS) : undefined;
    const verification = emailChanged ? this.newEmailVerification() : undefined;

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          ...(emailChanged ? { email: nextEmail, emailVerified: false } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
      });
      if (verification) {
        await tx.emailVerification.updateMany({
          where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() },
        });
        await tx.emailVerification.create({ data: { userId: user.id, ...verification.record } });
      }
      await tx.userSession.updateMany({
        where: { userId: user.id, ...(emailChanged ? {} : { tokenHash: { not: sha256Hex(jti) } }), revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
    });

    if (verification && nextEmail) {
      const sent = await this.sendEmailVerification(nextEmail, verification.rawToken);
      const passwordNoticeSent = input.password ? await this.sendPasswordChangedNotification(user.email) : undefined;
      return { emailChanged: true, verificationEmailSent: sent, ...(input.password ? { passwordChangeNotificationSent: passwordNoticeSent } : {}) };
    }
    const tokens = await this.issueTokens(user.id, user.email, user.roles[0] ?? UserRole.BUYER, ipAddress, userAgent);
    if (!input.password) return tokens;
    return { ...tokens, passwordChangeNotificationSent: await this.sendPasswordChangedNotification(user.email) };
  }

  async bootstrapPlatformOwnerMfa(input: { email: string; password: string; bootstrapToken: string }) {
    const configuredToken = this.config.get('security.adminMfaBootstrapToken', { infer: true });
    if (!configuredToken) throw new ForbiddenException('Administrator MFA bootstrap is not enabled on this deployment.');
    const supplied = Buffer.from(input.bootstrapToken);
    const expected = Buffer.from(configuredToken);
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      this.logger.debug('[bootstrap] FAIL: bootstrap_token_mismatch');
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }
    const user = await this.prisma.user.findUnique({ where: { email: input.email.trim().toLowerCase() } });
    // Email verification is NOT required for bootstrap: the deployment-only bootstrap
    // token + password together constitute sufficient proof of platform-owner identity.
    // A SUPER_ADMIN account that was created by admin tooling or whose email
    // verification email was never delivered must still be bootstrappable.
    if (!user) {
      this.logger.debug('[bootstrap] FAIL: user_not_found');
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }
    if (!user.roles.includes(UserRole.SUPER_ADMIN)) {
      this.logger.debug('[bootstrap] FAIL: role_not_super_admin (roles=%s)', user.roles.join(','));
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }
    if (user.status !== 'ACTIVE') {
      this.logger.debug('[bootstrap] FAIL: account_not_active (status=%s)', user.status);
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }
    const passwordValid = await argon2.verify(user.passwordHash, input.password);
    if (!passwordValid) {
      this.logger.debug('[bootstrap] FAIL: password_mismatch');
      throw new UnauthorizedException('Invalid bootstrap credentials.');
    }
    const alreadyEnrolled = await this.prisma.staffProfile.findFirst({
      where: { mfaEnabled: true, user: { roles: { has: UserRole.SUPER_ADMIN } } }, select: { id: true },
    });
    if (alreadyEnrolled) throw new ForbiddenException('Platform Owner MFA has already been bootstrapped.');

    const secret = createTotpSecret();
    const encryptionKey = this.config.get('security.adminMfaEncryptionKey', { infer: true }) as string;
    const encryptedSecret = encryptMfaSecret(secret, encryptionKey);
    await this.prisma.$transaction(async (tx) => {
      await tx.staffProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, fullName: user.email, permissions: [], mfaEnabled: true, mfaSecretEncrypted: encryptedSecret },
        update: { mfaEnabled: true, mfaSecretEncrypted: encryptedSecret },
      });
      // Ensure the account is marked email-verified so the admin login path works
      // immediately after bootstrap without a separate email verification step.
      if (!user.emailVerified) {
        await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
      }
      await tx.userSession.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { userId: user.id, action: 'PLATFORM_OWNER_MFA_BOOTSTRAPPED', resource: 'StaffProfile', resourceId: user.id } });
    });
    const label = encodeURIComponent(`ORIGIN:${user.email}`);
    const issuer = encodeURIComponent('ORIGIN Marketplace');
    return { email: user.email, secret, otpauthUri: `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30` };
  }

  // ---------------------------------------------------------------------------
  // Token management
  // ---------------------------------------------------------------------------

  async refresh(rawRefreshToken: string, ipAddress?: string, userAgent?: string) {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(rawRefreshToken, {
        secret: this.config.get('jwt.refreshSecret', { infer: true }) as string,
      });
    } catch {
      throw new UnauthorizedException('Refresh token is invalid or expired.');
    }

    const tokenHash = await argon2.hash(rawRefreshToken, ARGON2_OPTIONS);
    // Find by family, not by hash directly (hash changes each rotation)
    const stored = await this.prisma.refreshToken.findFirst({
      where: { userId: payload.sub, family: payload.jti, revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!stored) {
      // Possible reuse — revoke whole family
      await this.prisma.refreshToken.updateMany({
        where: { userId: payload.sub, family: payload.jti },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token reuse detected. Please log in again.');
    }

    const valid = await argon2.verify(stored.tokenHash, rawRefreshToken);
    if (!valid) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token is invalid.');
    }

    // Rotate: revoke old, issue new in same family
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: payload.sub },
      include: { staffProfile: { select: { isActive: true, mfaEnabled: true, mfaSecretEncrypted: true } } },
    });
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('Account is not active.');
    const adminRole = user.roles.find((role) => role !== UserRole.BUYER && role !== UserRole.SELLER);
    const mfaRequired = isAdminMfaEnabled(this.config);
    if (adminRole && (!user.emailVerified || !user.staffProfile?.isActive || (mfaRequired && (!user.staffProfile.mfaEnabled || !user.staffProfile.mfaSecretEncrypted)))) {
      throw new ForbiddenException({
        code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET',
        message: mfaRequired
          ? 'Staff access requires verified email and enrolled MFA.'
          : 'Staff access requires verified email and an active staff account.',
      });
    }
    return this.issueTokens(user.id, user.email, adminRole ?? this.primaryRole(user.roles), ipAddress, userAgent, payload.jti);
  }

  async logout(userId: string, jti: string): Promise<void> {
    // Revoke the specific session
    const jtiHash = sha256Hex(jti);
    await this.prisma.userSession.updateMany({
      where: { userId, tokenHash: jtiHash },
      data: { revokedAt: new Date() },
    });
    // Revoke all refresh tokens for this user (full logout)
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // ---------------------------------------------------------------------------
  // Email verification
  // ---------------------------------------------------------------------------

  async verifyEmail(token: string, ipAddress?: string, userAgent?: string) {
    const tokenHash = sha256Hex(token);
    const record = await this.prisma.emailVerification.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Verification link is invalid or has expired.');
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const owner = await tx.user.findUnique({ where: { id: record.userId }, select: { roles: true, status: true } });
      if (!owner || owner.status === 'SUSPENDED' || owner.status === 'CLOSED') {
        throw new ForbiddenException({ code: 'ACCOUNT_NOT_ELIGIBLE', message: 'This account cannot be activated.' });
      }
      const consumed = await tx.emailVerification.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw new BadRequestException({ code: 'EMAIL_VERIFICATION_TOKEN_INVALID', message: 'Verification link is invalid or has expired.' });
      return tx.user.update({
        where: { id: record.userId },
        data: { emailVerified: true, ...(owner.status === 'PENDING_VERIFICATION' ? { status: 'ACTIVE' as const } : {}) },
        select: { id: true, email: true, roles: true },
      });
    });
    const role = user.roles.find((item) => item !== UserRole.BUYER && item !== UserRole.SELLER)
      ?? user.roles[0]
      ?? UserRole.BUYER;
    if (role !== UserRole.BUYER && role !== UserRole.SELLER) {
      return { emailVerified: true, signInRequired: true, administrator: true };
    }
    return this.issueTokens(user.id, user.email, role, ipAddress, userAgent);
  }

  async resendEmailVerification(email: string): Promise<{ accepted: true }> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: { id: true, email: true, emailVerified: true, status: true },
    });
    if (!user || user.emailVerified || user.status === 'SUSPENDED' || user.status === 'CLOSED') return { accepted: true };
    await this.rotateAndSendVerification(user.id, user.email);
    return { accepted: true };
  }

  async resendOwnEmailVerification(userId: string): Promise<{ accepted: true; deliveryConfirmed: boolean; alreadyVerified?: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId }, select: { id: true, email: true, emailVerified: true, status: true },
    });
    if (!user) throw new NotFoundException('Account not found.');
    if (user.emailVerified) return { accepted: true, deliveryConfirmed: false, alreadyVerified: true };
    if (user.status === 'SUSPENDED' || user.status === 'CLOSED') {
      throw new ForbiddenException({ code: 'ACCOUNT_NOT_ELIGIBLE', message: 'This account cannot request email verification.' });
    }
    const deliveryConfirmed = await this.rotateAndSendVerification(user.id, user.email, true);
    return { accepted: true, deliveryConfirmed };
  }

  private async rotateAndSendVerification(userId: string, email: string, reportRateLimit = false): Promise<boolean> {
    const verification = this.newEmailVerification();
    const created = await this.prisma.$transaction(async (tx) => {
      // Serialize retries for one account so concurrent requests cannot bypass
      // the account-level cooldown.
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
      const latest = await tx.emailVerification.findFirst({
        where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true },
      });
      if (latest && Date.now() - latest.createdAt.getTime() < 60_000) {
        if (reportRateLimit) throw new HttpException({
          code: 'VERIFICATION_RESEND_RATE_LIMITED', message: 'Wait one minute before requesting another verification email.',
        }, HttpStatus.TOO_MANY_REQUESTS);
        return false;
      }
      await tx.emailVerification.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
      await tx.emailVerification.create({ data: { userId, ...verification.record } });
      return true;
    });
    if (!created) return false;
    return this.sendEmailVerification(email, verification.rawToken);
  }

  // ---------------------------------------------------------------------------
  // Password reset
  // ---------------------------------------------------------------------------

  async forgotPassword(email: string): Promise<boolean> {
    // Always return success to prevent user enumeration
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return false;

    const rawToken = generateToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

    await this.prisma.passwordReset.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    try {
      await this.emailService.sendPasswordReset(email, rawToken);
    } catch {
      await this.prisma.passwordReset.update({ where: { tokenHash }, data: { usedAt: new Date() } });
      return false;
    }
    this.logger.log(`Password reset requested for user ${user.id}`);
    return true;
  }

  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    const tokenHash = sha256Hex(token);
    const record = await this.prisma.passwordReset.findUnique({ where: { tokenHash }, include: { user: { select: { email: true } } } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Reset link is invalid or has expired.');
    }

    const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);

    await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.passwordReset.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (consumed.count !== 1) throw new BadRequestException('Reset link is invalid or has expired.');
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    });
    return this.sendPasswordChangedNotification(record.user.email);
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async createRegistrationUser(data: Prisma.UserCreateInput): Promise<{ id: string; email: string }> {
    try {
      return await this.prisma.user.create({ data, select: { id: true, email: true } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('An account with this email already exists.');
      }
      throw error;
    }
  }

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('An account with this email already exists.');
  }

  private newEmailVerification() {
    const rawToken = generateToken(32);
    return {
      rawToken,
      record: {
        tokenHash: sha256Hex(rawToken),
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24),
      },
    };
  }

  private primaryRole(roles: UserRole[]): UserRole {
    return roles.find((role) => role !== UserRole.BUYER && role !== UserRole.SELLER)
      ?? (roles.includes(UserRole.SELLER) ? UserRole.SELLER : UserRole.BUYER);
  }

  private async sendEmailVerification(email: string, rawToken: string): Promise<boolean> {
    try {
      await this.emailService.sendVerification(email, rawToken);
      return true;
    } catch {
      return false;
    }
  }

  private async sendPasswordChangedNotification(email: string): Promise<boolean> {
    try {
      await this.emailService.sendPasswordChanged(email);
      return true;
    } catch {
      return false;
    }
  }

  private async issueTokens(
    userId: string,
    email: string,
    role: UserRole,
    ipAddress?: string,
    userAgent?: string,
    existingFamily?: string,
  ) {
    const jti = uuidv4();
    const family = existingFamily ?? uuidv4();

    const accessExpiresIn = this.config.get('jwt.accessExpiresIn', { infer: true }) as string;
    const refreshExpiresIn = this.config.get('jwt.refreshExpiresIn', { infer: true }) as string;

    const payload: JwtPayload = { sub: userId, email, role, jti };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: accessExpiresIn as SignOptions['expiresIn'],
      secret: this.config.get('jwt.accessSecret', { infer: true }) as string,
    });

    const rawRefreshToken = generateToken(48);
    const refreshHash = await argon2.hash(rawRefreshToken, ARGON2_OPTIONS);

    const refreshMs = this.parseExpiresMs(refreshExpiresIn);
    const accessMs = this.parseExpiresMs(accessExpiresIn);

    await this.prisma.$transaction([
      // Store session for access token revocation
      this.prisma.userSession.create({
        data: {
          userId,
          tokenHash: sha256Hex(jti),
          userAgent,
          ipAddress,
          expiresAt: new Date(Date.now() + accessMs),
        },
      }),
      // Store hashed refresh token
      this.prisma.refreshToken.create({
        data: {
          userId,
          tokenHash: refreshHash,
          family,
          userAgent,
          ipAddress,
          expiresAt: new Date(Date.now() + refreshMs),
        },
      }),
    ]);

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: Math.floor(accessMs / 1000),
      tokenType: 'Bearer',
    };
  }

  private parseExpiresMs(expires: string): number {
    const match = expires.match(/^(\d+)([smhd])$/);
    if (!match) return 15 * 60 * 1000;
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
    return value * (multipliers[unit] ?? 1000);
  }
}
