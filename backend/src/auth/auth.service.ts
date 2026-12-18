import {
  Injectable, ConflictException, UnauthorizedException,
  BadRequestException, NotFoundException, ForbiddenException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../database/prisma.service';
import { RegisterBuyerDto, RegisterSupplierDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { generateToken, sha256Hex } from '../common/utilities/crypto';
import { AppConfig } from '../config/configuration';
import { BuyerType, SellerType, UserRole } from '@prisma/client';

const ARGON2_OPTIONS: argon2.HashOptions = {
  type: argon2.argon2id,
  memoryCost: 65536,  // 64 MiB
  timeCost: 3,
  parallelism: 4,
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<AppConfig>,
  ) {}

  // ---------------------------------------------------------------------------
  // Registration
  // ---------------------------------------------------------------------------

  async registerBuyer(dto: RegisterBuyerDto, ipAddress?: string): Promise<{ userId: string }> {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        roles: [UserRole.BUYER],
        status: 'PENDING_VERIFICATION',
        buyerProfile: {
          create: {
            displayName: dto.displayName,
            phone: dto.phone,
            country: dto.country,
            buyerType: dto.buyerType === 'business' ? BuyerType.BUSINESS : BuyerType.INDIVIDUAL,
          },
        },
      },
    });

    await this.sendEmailVerification(user.id, user.email);
    this.logger.log(`Buyer registered: ${user.id}`);
    return { userId: user.id };
  }

  async registerSupplier(dto: RegisterSupplierDto, ipAddress?: string): Promise<{ userId: string }> {
    await this.assertEmailAvailable(dto.email);
    const passwordHash = await argon2.hash(dto.password, ARGON2_OPTIONS);

    const commissionBps = this.config.get<number>('platform.defaultCommissionBps', { infer: true }) ?? 1500;

    const sellerTypes: Record<string, SellerType> = {
      artisan: SellerType.INDIVIDUAL_ARTISAN,
      cooperative: SellerType.ARTISAN_COOPERATIVE,
      brand: SellerType.BRAND,
      manufacturer: SellerType.MANUFACTURER,
      enterprise: SellerType.WHOLESALER,
    };
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        roles: [UserRole.SELLER],
        status: 'PENDING_VERIFICATION',
        sellerProfile: {
          create: {
            businessName: dto.businessName,
            sellerType: sellerTypes[dto.businessType] ?? SellerType.INDIVIDUAL_ARTISAN,
            country: dto.country,
            phone: dto.phone,
            commissionRateBps: commissionBps,
            isActive: false,
          },
        },
      },
    });

    await this.sendEmailVerification(user.id, user.email);
    this.logger.log(`Supplier registered: ${user.id}`);
    return { userId: user.id };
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
      throw new ForbiddenException('Your account has been suspended. Contact support.');
    }
    if (user.status === 'CLOSED') {
      throw new ForbiddenException('This account is closed.');
    }

    const tokens = await this.issueTokens(user.id, user.email, this.primaryRole(user.roles), ipAddress, userAgent);
    return tokens;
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

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: payload.sub } });
    return this.issueTokens(user.id, user.email, this.primaryRole(user.roles), ipAddress, userAgent, payload.jti);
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

  async verifyEmail(token: string): Promise<void> {
    const tokenHash = sha256Hex(token);
    const record = await this.prisma.emailVerification.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Verification link is invalid or has expired.');
    }

    await this.prisma.$transaction([
      this.prisma.emailVerification.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: true, status: 'ACTIVE' },
      }),
    ]);
  }

  // ---------------------------------------------------------------------------
  // Password reset
  // ---------------------------------------------------------------------------

  async forgotPassword(email: string): Promise<void> {
    // Always return success to prevent user enumeration
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;

    const rawToken = generateToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60); // 1 hour

    await this.prisma.passwordReset.create({
      data: { userId: user.id, tokenHash, expiresAt },
    });

    // TODO: Send email via notification service
    this.logger.log(`Password reset requested for user ${user.id}`);
  }

  async resetPassword(token: string, newPassword: string): Promise<void> {
    const tokenHash = sha256Hex(token);
    const record = await this.prisma.passwordReset.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new BadRequestException('Reset link is invalid or has expired.');
    }

    const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);

    await this.prisma.$transaction([
      this.prisma.passwordReset.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      // Revoke all sessions
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  private async assertEmailAvailable(email: string): Promise<void> {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('An account with this email already exists.');
  }

  private async sendEmailVerification(userId: string, _email: string): Promise<void> {
    const rawToken = generateToken(32);
    const tokenHash = sha256Hex(rawToken);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24 hours

    await this.prisma.emailVerification.create({
      data: { userId, tokenHash, expiresAt },
    });

    // TODO: Wire to notification/email service
    this.logger.log(`Email verification token created for user ${userId}`);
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

    const accessExpiresIn = this.config.get('jwt.accessExpiresIn', { infer: true }) ?? '15m';
    const refreshExpiresIn = this.config.get('jwt.refreshExpiresIn', { infer: true }) ?? '7d';

    const payload: JwtPayload = { sub: userId, email, role, jti };

    const accessToken = this.jwtService.sign(payload, {
      expiresIn: accessExpiresIn as import('@nestjs/jwt').JwtSignOptions['expiresIn'],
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

  private primaryRole(roles: UserRole[]): UserRole {
    const priority = [
      UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.USER_ADMIN,
      UserRole.PRODUCT_ADMIN, UserRole.OPERATIONS_ADMIN, UserRole.FINANCE_MANAGER,
      UserRole.LOGISTICS_MANAGER, UserRole.WAREHOUSE_OPERATOR, UserRole.SUPPORT_AGENT,
      UserRole.SELLER, UserRole.BUYER,
    ];
    return priority.find((role) => roles.includes(role)) ?? UserRole.BUYER;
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
