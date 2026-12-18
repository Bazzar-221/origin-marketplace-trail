import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole, LedgerEntryType } from '@prisma/client';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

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

  async updateByUserId(userId: string, data: Partial<{ biography: string; city: string; region: string; websiteUrl: string }>) {
    const supplier = await this.findByUserId(userId);
    const { biography, ...profileFields } = data;
    return this.prisma.sellerProfile.update({
      where: { id: supplier.id },
      data: { ...profileFields, ...(biography !== undefined ? { description: biography } : {}) },
    });
  }

  async getEarnings(supplierId: string, user: JwtPayload) {
    // Suppliers can only see their own earnings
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
