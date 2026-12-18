import {
  Injectable, NotFoundException, ForbiddenException,
  BadRequestException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { toMinorUnits } from '../common/utilities/money';
import { UserRole, ProductStatus } from '@prisma/client';

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    + '-' + Math.random().toString(36).slice(2, 7);
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async create(dto: CreateProductDto, user: JwtPayload) {
    const seller = await this.getSellerOrThrow(user);

    const priceMinor = toMinorUnits(dto.wholesalePrice, dto.priceCurrency);

    const product = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          sellerProfileId: seller.id,
          categoryId: dto.categoryId,
          name: dto.name,
          slug: slugify(dto.name),
          description: dto.description,
          countryOfOrigin: dto.countryOfOrigin,
          wholesalePriceMinorUnits: priceMinor,
          priceCurrency: dto.priceCurrency,
          moq: dto.moq,
          packagingInfo: dto.packagingInfo,
          weightGrams: dto.weightGrams,
          productionLeadDays: dto.productionLeadDays,
          status: ProductStatus.DRAFT,
        },
      });
      await tx.inventory.create({
        data: { productId: p.id, quantityOnHand: dto.initialStock },
      });
      return p;
    });

    return product;
  }

  async findAll(query: QueryProductsDto) {
    const { page, limit, sortBy, sortDir, q, categoryId, supplierId, origin, maxPrice, maxMoq } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {
      status: ProductStatus.ACTIVE,
      ...(categoryId && { categoryId }),
          ...(supplierId && { sellerProfileId: supplierId }),
      ...(origin && { countryOfOrigin: { contains: origin, mode: 'insensitive' } }),
      ...(maxMoq && { moq: { lte: maxMoq } }),
      ...(q && {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      }),
    };

    if (maxPrice !== undefined) {
      // Compare against minor units using a rough conversion (display only — no currency conversion)
      where['wholesalePriceMinorUnits'] = { lte: BigInt(Math.round(maxPrice * 100)) };
    }

    const orderBy = sortBy === 'price'
      ? { wholesalePriceMinorUnits: sortDir }
      : sortBy === 'name'
      ? { name: sortDir }
      : { createdAt: sortDir };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: limit,
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          seller: { select: { businessName: true, country: true, verificationStatus: true } },
          inventory: { select: { quantityOnHand: true, quantityReserved: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findOne(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        seller: {
          select: {
            id: true, businessName: true, country: true,
            verificationStatus: true, description: true, city: true,
          },
        },
        category: true,
        inventory: true,
        attributes: true,
        variants: true,
      },
    });
    if (!product || product.status === ProductStatus.ARCHIVED) {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  async update(id: string, dto: Partial<CreateProductDto>, user: JwtPayload) {
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);

    const updateData: Record<string, unknown> = {};
    if (dto.name) updateData['name'] = dto.name;
    if (dto.description) updateData['description'] = dto.description;
    if (dto.wholesalePrice && dto.priceCurrency) {
      updateData['wholesalePriceMinorUnits'] = toMinorUnits(dto.wholesalePrice, dto.priceCurrency);
      updateData['priceCurrency'] = dto.priceCurrency;
    }
    if (dto.moq) updateData['moq'] = dto.moq;
    if (dto.productionLeadDays !== undefined) updateData['productionLeadDays'] = dto.productionLeadDays;
    if (dto.countryOfOrigin) updateData['countryOfOrigin'] = dto.countryOfOrigin;

    return this.prisma.product.update({ where: { id }, data: updateData });
  }

  async publish(id: string, user: JwtPayload) {
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);

    if (product.status !== ProductStatus.DRAFT && product.status !== ProductStatus.REJECTED) {
      throw new BadRequestException('Only draft or rejected products can be submitted for approval.');
    }

    return this.prisma.product.update({
      where: { id },
      data: { status: ProductStatus.PENDING_APPROVAL },
    });
  }

  async adminApprove(id: string, approve: boolean, reason?: string) {
    const product = await this.prisma.product.findUniqueOrThrow({ where: { id } });
    if (product.status !== ProductStatus.PENDING_APPROVAL) {
      throw new BadRequestException('Product is not pending approval.');
    }
    return this.prisma.product.update({
      where: { id },
      data: {
        status: approve ? ProductStatus.ACTIVE : ProductStatus.REJECTED,
        rejectionReason: approve ? null : (reason ?? 'No reason provided'),
        publishedAt: approve ? new Date() : null,
      },
    });
  }

  async archive(id: string, user: JwtPayload) {
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);
    return this.prisma.product.update({
      where: { id },
      data: { status: ProductStatus.ARCHIVED },
    });
  }

  async getMyProducts(user: JwtPayload, query: QueryProductsDto) {
    const seller = await this.getSellerOrThrow(user);
    const { page, limit } = query;
    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where: { sellerProfileId: seller.id },
        skip,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: { images: { take: 1 }, inventory: true },
      }),
      this.prisma.product.count({ where: { sellerProfileId: seller.id } }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  private async getSellerOrThrow(user: JwtPayload) {
    const seller = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
    if (!seller) throw new ForbiddenException('Seller profile not found.');
    return seller;
  }

  private async assertOwnership(sellerProfileId: string, user: JwtPayload) {
    const adminRoles: UserRole[] = [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.PRODUCT_ADMIN];
    if (adminRoles.includes(user.role)) return;
    if (user.role !== UserRole.SELLER) throw new ForbiddenException('Seller access required.');
    const seller = await this.getSellerOrThrow(user);
    if (seller.id !== sellerProfileId) throw new ForbiddenException('You can only manage your own products.');
  }
}
