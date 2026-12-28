import { VerificationPolicyService } from '../src/common/verification/verification-policy.service';
import { PrismaService } from '../src/database/prisma.service';

describe('VerificationPolicyService', () => {
  const prisma = {
    user: { findUnique: jest.fn() },
    sellerProfile: { findUnique: jest.fn() },
    buyerProfile: { findUnique: jest.fn() },
  };
  const service = new VerificationPolicyService(prisma as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('allows verified buyers and blocks unverified checkout with a stable code', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({ emailVerified: true });
    await expect(service.requireEmailVerified('buyer-id')).resolves.toBeUndefined();

    prisma.user.findUnique.mockResolvedValueOnce({ emailVerified: false });
    await expect(service.requireEmailVerified('buyer-id')).rejects.toMatchObject({
      response: { code: 'EMAIL_VERIFICATION_REQUIRED' },
    });
  });

  it('requires seller approval independently of email verification', async () => {
    prisma.sellerProfile.findUnique.mockResolvedValueOnce({ verificationStatus: 'PENDING', isActive: false });
    await expect(service.requireSellerApproved('artisan-id')).rejects.toMatchObject({
      response: { code: 'SELLER_APPROVAL_REQUIRED' },
    });
    prisma.sellerProfile.findUnique.mockResolvedValueOnce({ verificationStatus: 'APPROVED', isActive: true });
    await expect(service.requireSellerApproved('artisan-id')).resolves.toBeUndefined();
  });

  it('separates wholesale profile existence from business approval', async () => {
    prisma.buyerProfile.findUnique.mockResolvedValueOnce({
      buyerType: 'BUSINESS', businessProfile: { id: 'business-id', verificationStatus: 'PENDING' },
    });
    await expect(service.requireWholesaleProfile('buyer-id')).resolves.toEqual({ id: 'business-id', verificationStatus: 'PENDING' });

    prisma.buyerProfile.findUnique.mockResolvedValueOnce({
      buyerType: 'BUSINESS', businessProfile: { id: 'business-id', verificationStatus: 'PENDING' },
    });
    await expect(service.requireWholesaleBusinessVerified('buyer-id')).rejects.toMatchObject({
      response: { code: 'WHOLESALE_BUSINESS_VERIFICATION_REQUIRED' },
    });
  });

  it('requires verified email and MFA state for staff', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      emailVerified: true,
      roles: ['SUPPORT_AGENT'],
      staffProfile: { isActive: true, mfaEnabled: false, mfaSecretEncrypted: null },
    });
    await expect(service.requireStaffVerifiedAndMfa('staff-id')).rejects.toMatchObject({
      response: { code: 'STAFF_SECURITY_REQUIREMENTS_NOT_MET' },
    });
  });
});
