import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';
import { sha256Hex } from '../../common/utilities/crypto';
import { AppConfig, isAdminMfaEnabled } from '../../config/configuration';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private readonly configService: ConfigService<AppConfig>,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get('jwt.accessSecret', { infer: true }) as string,
      passReqToCallback: false,
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    // Check the user is still active
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true, email: true, roles: true, status: true, emailVerified: true,
        staffProfile: { select: { isActive: true, mfaEnabled: true, mfaSecretEncrypted: true } },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is not active.');
    }

    const adminRole = user.roles.find((role) => role !== UserRole.BUYER && role !== UserRole.SELLER);
    const mfaRequired = isAdminMfaEnabled(this.configService);
    if (adminRole && (!user.emailVerified || !user.staffProfile?.isActive || (mfaRequired && (!user.staffProfile.mfaEnabled || !user.staffProfile.mfaSecretEncrypted)))) {
      throw new ForbiddenException({
        code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET',
        message: mfaRequired
          ? 'Staff access requires verified email and enrolled MFA.'
          : 'Staff access requires verified email and an active staff account.',
      });
    }

    // Check the specific session has not been revoked
    const jtiHash = sha256Hex(payload.jti);
    const session = await this.prisma.userSession.findUnique({
      where: { tokenHash: jtiHash },
    });

    if (!session || session.revokedAt || session.expiresAt < new Date()) {
      throw new UnauthorizedException('Session has been revoked or expired.');
    }

    return { ...payload, email: user.email, role: adminRole ?? user.roles[0] ?? UserRole.BUYER };
  }
}
