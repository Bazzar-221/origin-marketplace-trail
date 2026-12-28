import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole, LedgerEntryType, DocumentType } from '@prisma/client';
import { VerificationPolicyService } from '../common/verification/verification-policy.service';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class SuppliersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly verificationPolicy: VerificationPolicyService,
    private readonly storage: StorageService,
    private readonly emailService: EmailService,
  ) {}

  async findAll(page = 1, limit = 20, q?: string) {
    const skip = (page - 1) * limit;
    const where = {
      isActive: true,
      verificationStatus: 'APPROVED' as const,
      ...(q && { businessName: { contains: q, mode: 'insensitive' as const } }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.sellerProfile.findMany({
        where,
        skip,
        take: limit,
        select: {
          id: true, businessName: true, sellerType: true,
          country: true, city: true, description: true, verificationStatus: true,
        },
        orderBy: { businessName: 'asc' },
      }),
      this.prisma.sellerProfile.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findByUserId(userId: string) {
    const supplier = await this.prisma.sellerProfile.findUnique({ where: { userId } });
    if (!supplier) throw new NotFoundException('Supplier profile not found.');
    return supplier;
  }

  async findById(id: string) {
    const supplier = await this.prisma.sellerProfile.findUnique({
      where: { id },
      select: {
        id: true, businessName: true, sellerType: true,
        country: true, city: true, region: true, description: true,
        websiteUrl: true, verificationStatus: true, isActive: true,
        createdAt: true,
      },
    });
    if (!supplier || !supplier.isActive) throw new NotFoundException('Supplier not found.');
    return supplier;
  }

  async updateByUserId(userId: string, data: Partial<{ description: string; city: string; region: string; websiteUrl: string }>) {
    const supplier = await this.findByUserId(userId);
    return this.prisma.sellerProfile.update({
      where: { id: supplier.id },
      data,
    });
  }

  async updateFullProfile(userId: string, data: {
    businessName?: string;
    description?: string;
    city?: string;
    region?: string;
    websiteUrl?: string;
    phone?: string;
    storyTitle?: string;
    storyBody?: string;
    craftingTechniques?: string;
    materialsUsed?: string;
    slug?: string;
  }) {
    const supplier = await this.findByUserId(userId);
    const { businessName, description, ...rest } = data;
    return this.prisma.sellerProfile.update({
      where: { id: supplier.id },
      data: {
        ...(businessName !== undefined ? { businessName } : {}),
        ...(description !== undefined ? { description } : {}),
        ...rest,
      },
    });
  }

  async submitVerification(userId: string) {
    await this.verificationPolicy.requireEmailVerified(userId);
    const supplier = await this.findByUserId(userId);
    if (supplier.verificationStatus === 'APPROVED' && supplier.isActive) return supplier;
    if (supplier.verificationStatus === 'PENDING' || supplier.verificationStatus === 'UNDER_REVIEW') return supplier;
    if (!supplier.businessName.trim() || !supplier.country.trim()) {
      throw new BadRequestException({ code: 'SELLER_PROFILE_INCOMPLETE', message: 'Add your business name and country before submitting verification.' });
    }
    const documentCount = await this.prisma.sellerDocument.count({ where: { sellerProfileId: supplier.id } });
    if (!documentCount) {
      throw new BadRequestException({ code: 'SELLER_DOCUMENTS_REQUIRED', message: 'Upload at least one identity, business, origin, or certification document before submitting.' });
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sellerProfile.update({
        where: { id: supplier.id },
        data: { verificationStatus: 'PENDING', isActive: false, verifiedAt: null },
      });
      await tx.sellerVerification.create({ data: { sellerProfileId: supplier.id, status: 'PENDING' } });
      return updated;
    });
    const [seller, administrators] = await Promise.all([
      this.prisma.sellerProfile.findUnique({ where: { id: supplier.id }, select: { businessName: true, user: { select: { email: true } } } }),
      this.prisma.user.findMany({
        where: { roles: { hasSome: [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.OPERATIONS_ADMIN] }, status: 'ACTIVE', emailVerified: true },
        select: { email: true },
      }),
    ]);
    const sellerEmail = seller?.user.email;
    const adminEmails = [...new Set(administrators.map((user) => user.email).filter((email) => email !== sellerEmail))];
    const delivery = await Promise.allSettled([
      ...(sellerEmail ? [this.emailService.sendSellerApplicationReceived(sellerEmail, seller.businessName)] : []),
      ...adminEmails.map((email) => this.emailService.sendSellerApplicationAdmin(email, seller?.businessName ?? updated.businessName, updated.id)),
    ]);
    return { ...updated, emailDelivery: { sellerNoticeSent: sellerEmail ? delivery[0]?.status === 'fulfilled' : false, adminNoticesAccepted: delivery.slice(sellerEmail ? 1 : 0).filter((item) => item.status === 'fulfilled').length } };
  }

  async listVerificationDocuments(userId: string) {
    const supplier = await this.findByUserId(userId);
    return this.prisma.sellerDocument.findMany({
      where: { sellerProfileId: supplier.id },
      select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true, notes: true },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async uploadVerificationDocument(userId: string, documentType: DocumentType, file: Express.Multer.File) {
    const supplier = await this.findByUserId(userId);
    if (supplier.verificationStatus === 'APPROVED') {
      throw new BadRequestException({ code: 'SELLER_ALREADY_APPROVED', message: 'Contact support to update documents for an approved seller.' });
    }
    const uploaded = await this.storage.uploadVerificationDocument(file, userId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const document = await tx.sellerDocument.create({
          data: {
            sellerProfileId: supplier.id, documentType, fileUrl: '',
            fileKey: uploaded.key, fileName: file.originalname.slice(0, 255),
          },
          select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true },
        });
        return tx.sellerDocument.update({
          where: { id: document.id },
          data: { fileUrl: `/api/v1/suppliers/me/verification/documents/${document.id}/download` },
          select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true },
        });
      });
    } catch (error) {
      await this.storage.delete(uploaded.key);
      throw error;
    }
  }

  async getOwnVerificationDocumentDownloadUrl(userId: string, documentId: string) {
    const supplier = await this.findByUserId(userId);
    const document = await this.prisma.sellerDocument.findFirst({ where: { id: documentId, sellerProfileId: supplier.id }, select: { fileKey: true } });
    if (!document) throw new NotFoundException('Verification document not found.');
    return { url: await this.storage.createPrivateDownloadUrl(document.fileKey), expiresIn: 300 };
  }

  async getEarnings(supplierId: string, user: JwtPayload) {
    // Sellers can view their own earnings regardless of verification status.
    // Verification approval is only required for restricted financial operations (e.g. payout requests).
    if (user.role === UserRole.SELLER) {
      const supplier = await this.findByUserId(user.sub);
      if (supplier.id !== supplierId) {
        throw new ForbiddenException('You can only view your own earnings.');
      }
    }

    const account = await this.prisma.sellerLedgerAccount.findUnique({
      where: { sellerProfileId: supplierId },
      include: {
        entries: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });

    if (!account) {
      return { totalEarnings: '0', entries: [], currency: 'USD' };
    }

    const earnings = account.entries
      .filter((e) => e.entryType === LedgerEntryType.SUPPLIER_EARNINGS)
      .reduce((sum, e) => sum + e.amountMinorUnits, 0n);

    return {
      totalEarningsMinorUnits: earnings.toString(),
      currency: account.currency,
      entries: account.entries.map((e) => ({
        id: e.id,
        type: e.entryType,
        amountMinorUnits: e.amountMinorUnits.toString(),
        currency: e.currency,
        reference: e.reference,
        description: e.description,
        createdAt: e.createdAt,
      })),
    };
  }
}
