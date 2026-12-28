import { ForbiddenException, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { UserRole } from '@prisma/client';
import { AppConfig, isAdminMfaEnabled } from '../../config/configuration';

const policyError = (code: string, message: string) =>
  new ForbiddenException({ code, message });

@Injectable()
export class VerificationPolicyService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly config?: ConfigService<AppConfig>,
  ) {}

  async requireEmailVerified(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId }, select: { emailVerified: true },
    });
    if (!user) throw policyError('ACCOUNT_NOT_FOUND', 'Account not found.');
    if (!user.emailVerified) {
      throw policyError('EMAIL_VERIFICATION_REQUIRED', 'Verify your email address before this action.');
    }
  }

  async requireSellerApproved(userId: string): Promise<void> {
    const seller = await this.prisma.sellerProfile.findUnique({
      where: { userId }, select: { verificationStatus: true, isActive: true },
    });
    if (!seller) throw policyError('SELLER_PROFILE_REQUIRED', 'Complete your seller profile first.');
    if (seller.verificationStatus !== 'APPROVED' || !seller.isActive) {
      throw policyError('SELLER_APPROVAL_REQUIRED', 'Seller verification must be approved before this action.');
    }
  }

  async requireWholesaleProfile(userId: string) {
    const profile = await this.prisma.buyerProfile.findUnique({
      where: { userId },
      select: { buyerType: true, businessProfile: { select: { id: true, verificationStatus: true } } },
    });
    if (!profile || profile.buyerType !== 'BUSINESS' || !profile.businessProfile) {
      throw policyError('WHOLESALE_PROFILE_REQUIRED', 'Complete a wholesale business profile before submitting a request.');
    }
    return profile.businessProfile;
  }

  async requireWholesaleBusinessVerified(userId: string): Promise<void> {
    const business = await this.requireWholesaleProfile(userId);
    if (business.verificationStatus !== 'APPROVED') {
      throw policyError('WHOLESALE_BUSINESS_VERIFICATION_REQUIRED', 'Business verification is required for restricted wholesale features.');
    }
  }

  async requireStaffVerifiedAndMfa(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        emailVerified: true,
        roles: true,
        staffProfile: { select: { isActive: true, mfaEnabled: true, mfaSecretEncrypted: true } },
      },
    });
    if (!user) throw policyError('ACCOUNT_NOT_FOUND', 'Account not found.');
    const staffRoles = user.roles.filter((role) => role !== UserRole.BUYER && role !== UserRole.SELLER);
    const mfaRequired = isAdminMfaEnabled(this.config);
    if (staffRoles.length && (!user.emailVerified || !user.staffProfile?.isActive || (mfaRequired && (!user.staffProfile.mfaEnabled || !user.staffProfile.mfaSecretEncrypted)))) {
      throw policyError(
        'STAFF_SECURITY_REQUIREMENTS_NOT_MET',
        mfaRequired
          ? 'Staff access requires verified email and enrolled MFA.'
          : 'Staff access requires verified email and an active staff account.',
      );
    }
  }
}
