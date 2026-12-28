import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { VerificationPolicyService } from '../common/verification/verification-policy.service';
import { DocumentType, UserRole } from '@prisma/client';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';

export type WholesaleRequestInput = {
  title?: string;
  notes?: string;
  deliveryCountry?: string;
  deliveryAddress?: string;
  deliveryDeadline?: string;
  items: Array<{ productId: string; targetQuantity: number; targetPriceMinorUnits?: string; targetCurrency?: string; notes?: string }>;
};

@Injectable()
export class WholesaleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly verificationPolicy: VerificationPolicyService,
    private readonly storage: StorageService,
    private readonly emailService: EmailService,
  ) {}

  async listBusinessDocuments(userId: string) {
    const business = await this.verificationPolicy.requireWholesaleProfile(userId);
    return this.prisma.businessDocument.findMany({
      where: { businessProfileId: business.id },
      select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true },
      orderBy: { uploadedAt: 'desc' },
    });
  }

  async uploadBusinessDocument(userId: string, documentType: DocumentType, file: Express.Multer.File) {
    const business = await this.verificationPolicy.requireWholesaleProfile(userId);
    if (business.verificationStatus === 'APPROVED') {
      throw new BadRequestException({ code: 'WHOLESALE_BUSINESS_ALREADY_APPROVED', message: 'Contact support to update documents for an approved business.' });
    }
    const uploaded = await this.storage.uploadVerificationDocument(file, userId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const document = await tx.businessDocument.create({
          data: { businessProfileId: business.id, documentType, fileUrl: '', fileKey: uploaded.key, fileName: file.originalname.slice(0, 255) },
          select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true },
        });
        return tx.businessDocument.update({
          where: { id: document.id },
          data: { fileUrl: `/api/v1/wholesale/business/documents/${document.id}/download` },
          select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true },
        });
      });
    } catch (error) {
      await this.storage.delete(uploaded.key);
      throw error;
    }
  }

  async getOwnBusinessDocumentDownloadUrl(userId: string, documentId: string) {
    const business = await this.verificationPolicy.requireWholesaleProfile(userId);
    const document = await this.prisma.businessDocument.findFirst({ where: { id: documentId, businessProfileId: business.id }, select: { fileKey: true } });
    if (!document) throw new BadRequestException({ code: 'BUSINESS_DOCUMENT_NOT_FOUND', message: 'Business verification document not found.' });
    return { url: await this.storage.createPrivateDownloadUrl(document.fileKey), expiresIn: 300 };
  }

  async submitRequest(userId: string, input: WholesaleRequestInput) {
    await this.verificationPolicy.requireEmailVerified(userId);
    const business = await this.verificationPolicy.requireWholesaleProfile(userId);
    if (!input.items.length) throw new BadRequestException({ code: 'WHOLESALE_ITEMS_REQUIRED', message: 'Add at least one product to the request.' });

    const ids = [...new Set(input.items.map((item) => item.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: ids }, status: 'ACTIVE', seller: { isActive: true, verificationStatus: 'APPROVED' } },
      select: { id: true, moq: true },
    });
    const productById = new Map(products.map((product) => [product.id, product]));
    for (const item of input.items) {
      const product = productById.get(item.productId);
      if (!product) throw new BadRequestException({ code: 'WHOLESALE_PRODUCT_UNAVAILABLE', message: 'One or more requested products are unavailable.' });
      if (item.targetQuantity < product.moq) throw new BadRequestException({ code: 'WHOLESALE_MOQ_NOT_MET', message: `Requested quantity must meet the product minimum order quantity of ${product.moq}.` });
    }

    const request = await this.prisma.wholesaleRequest.create({
      data: {
        businessProfileId: business.id,
        title: input.title,
        notes: input.notes,
        deliveryCountry: input.deliveryCountry,
        deliveryAddress: input.deliveryAddress,
        deliveryDeadline: input.deliveryDeadline ? new Date(input.deliveryDeadline) : undefined,
        status: 'SUBMITTED',
        items: { create: input.items.map((item) => ({
          productId: item.productId,
          targetQuantity: item.targetQuantity,
          targetPriceMinorUnits: item.targetPriceMinorUnits === undefined ? undefined : BigInt(item.targetPriceMinorUnits),
          targetCurrency: item.targetCurrency ?? 'USD',
          notes: item.notes,
        })) },
      },
      include: { items: true },
    });
    const [buyer, sellers, administrators] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } }),
      this.prisma.sellerProfile.findMany({ where: { products: { some: { id: { in: ids } } } }, select: { user: { select: { email: true } } } }),
      this.prisma.user.findMany({
        where: { roles: { hasSome: [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.OPERATIONS_ADMIN] }, status: 'ACTIVE', emailVerified: true },
        select: { email: true },
      }),
    ]);
    const sellerEmails = [...new Set(sellers.map((seller) => seller.user.email).filter((email) => email !== buyer?.email))];
    const adminEmails = [...new Set(administrators.map((administrator) => administrator.email).filter((email) => email !== buyer?.email && !sellerEmails.includes(email)))];
    const deliveries = await Promise.allSettled([
      ...(buyer ? [this.emailService.sendWholesaleConfirmation(buyer.email, request.id)] : []),
      ...sellerEmails.map((email) => this.emailService.sendWholesaleSellerNotice(email, request.id)),
      ...adminEmails.map((email) => this.emailService.sendWholesaleAdminNotice(email, request.id)),
    ]);
    const buyerNoticeOffset = buyer ? 1 : 0;
    return {
      ...request,
      emailDelivery: {
        buyerConfirmationSent: buyer ? deliveries[0]?.status === 'fulfilled' : false,
        sellerNoticesAccepted: deliveries.slice(buyerNoticeOffset, buyerNoticeOffset + sellerEmails.length).filter((item) => item.status === 'fulfilled').length,
        adminNoticesAccepted: deliveries.slice(buyerNoticeOffset + sellerEmails.length).filter((item) => item.status === 'fulfilled').length,
      },
    };
  }

  async listMyRequests(userId: string) {
    const business = await this.verificationPolicy.requireWholesaleProfile(userId);
    return this.prisma.wholesaleRequest.findMany({
      where: { businessProfileId: business.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { items: true },
    });
  }
}
