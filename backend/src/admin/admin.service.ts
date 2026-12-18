import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ProductsService } from '../products/products.service';
import { ProductStatus } from '@prisma/client';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
  ) {}

  async listUsers(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, email: true, roles: true, status: true,
          emailVerified: true, createdAt: true,
          buyerProfile: { select: { displayName: true, country: true } },
          sellerProfile: { select: { businessName: true, verificationStatus: true } },
        },
      }),
      this.prisma.user.count(),
    ]);
    return { items, total, page, limit };
  }

  async listOrders(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        skip, take: limit,
        orderBy: { placedAt: 'desc' },
        include: {
          buyer: { select: { displayName: true } },
          sellerOrders: { select: { id: true, status: true, sellerProfileId: true, totalMinorUnits: true } },
        },
      }),
      this.prisma.order.count(),
    ]);
    return { items, total, page, limit };
  }

  async listPayments(page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        skip, take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, orderId: true, provider: true, status: true,
          amountMinorUnits: true, currency: true, createdAt: true, verifiedAt: true,
        },
      }),
      this.prisma.payment.count(),
    ]);
    return { items, total, page, limit };
  }

  async getPendingProducts() {
    return this.prisma.product.findMany({
      where: { status: ProductStatus.PENDING_APPROVAL },
      include: {
        seller: { select: { businessName: true } },
        images: { take: 1 },
      },
      orderBy: { updatedAt: 'asc' },
    });
  }

  async approveProduct(id: string, approve: boolean, reviewerId: string, reason?: string) {
    const result = await this.productsService.adminApprove(id, approve, reason);
    await this.prisma.auditLog.create({
      data: {
        userId: reviewerId,
        action: approve ? 'PRODUCT_APPROVED' : 'PRODUCT_REJECTED',
        resource: 'Product',
        resourceId: id,
        metadata: { reason },
      },
    });
    return result;
  }

  async getPendingSuppliers() {
    return this.prisma.sellerProfile.findMany({
      where: { verificationStatus: 'PENDING' },
      orderBy: { updatedAt: 'asc' },
    });
  }

  async verifySupplier(id: string, approve: boolean, reviewerId: string, reason?: string) {
    const supplier = await this.prisma.sellerProfile.update({
      where: { id },
      data: {
        verificationStatus: approve ? 'APPROVED' : 'REJECTED',
        isActive: approve,
        verifiedAt: approve ? new Date() : null,
      },
    });
    await this.prisma.sellerVerification.create({
      data: {
        sellerProfileId: id,
        status: approve ? 'APPROVED' : 'REJECTED',
        notes: reason,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
      },
    });
    await this.prisma.auditLog.create({
      data: {
        userId: reviewerId,
        action: approve ? 'SUPPLIER_APPROVED' : 'SUPPLIER_REJECTED',
        resource: 'SupplierProfile',
        resourceId: id,
        metadata: { reason },
      },
    });
    return supplier;
  }

  async updateUserStatus(userId: string, status: string, adminId: string) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { status: status as any },
    });
    await this.prisma.auditLog.create({
      data: {
        userId: adminId,
        action: 'USER_STATUS_CHANGED',
        resource: 'User',
        resourceId: userId,
        metadata: { newStatus: status },
      },
    });
    return { id: user.id, status: user.status };
  }
}
