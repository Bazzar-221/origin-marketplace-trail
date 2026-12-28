import {
  Injectable, NotFoundException, ForbiddenException,
  BadRequestException, Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateProductDto, ProductAttributeInputDto, ProductCertificationInputDto, ProductVariantInputDto, UpdateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { toMinorUnits } from '../common/utilities/money';
import { Prisma, UserRole, ProductStatus } from '@prisma/client';
import { StorageService } from '../storage/storage.service';
import { VerificationPolicyService } from '../common/verification/verification-policy.service';

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    + '-' + Math.random().toString(36).slice(2, 7);
}

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly verificationPolicy: VerificationPolicyService,
  ) {}

  async addImage(productId: string, file: Express.Multer.File, user: JwtPayload) {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { sellerProfileId: true, status: true, images: { select: { id: true } } } });
    if (!product) throw new NotFoundException('Product not found.');
    await this.assertOwnership(product.sellerProfileId, user);
    this.assertEditableStatus(product.status);
    if (product.images.length >= 4) throw new BadRequestException('A product can have at most 4 images.');
    const uploaded = await this.storage.upload(file, user.sub, 'origin/products');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const current = await tx.product.findUnique({ where: { id: productId }, select: { status: true, images: { select: { id: true } } } });
        if (!current) throw new NotFoundException('Product not found.');
        this.assertEditableStatus(current.status);
        if (current.images.length >= 4) throw new BadRequestException('A product can have at most 4 images.');
        const image = await tx.productImage.create({
          data: { productId, url: uploaded.url, key: uploaded.key, altText: file.originalname.slice(0, 200), sortOrder: current.images.length, isPrimary: current.images.length === 0 },
        });
        if (current.status === ProductStatus.ACTIVE) await this.markForReview(tx, productId);
        return image;
      });
    } catch (error) {
      await this.storage.delete(uploaded.key);
      throw error;
    }
  }

  async removeImage(productId: string, imageId: string, user: JwtPayload) {
    const image = await this.prisma.productImage.findFirst({ where: { id: imageId, productId }, include: { product: { select: { sellerProfileId: true, status: true } } } });
    if (!image) throw new NotFoundException('Product image not found.');
    await this.assertOwnership(image.product.sellerProfileId, user);
    this.assertEditableStatus(image.product.status);
    await this.prisma.$transaction(async (tx) => {
      await tx.productImage.delete({ where: { id: imageId } });
      const remaining = await tx.productImage.findMany({ where: { productId }, orderBy: { sortOrder: 'asc' }, select: { id: true } });
      for (const [sortOrder, replacement] of remaining.entries()) {
        await tx.productImage.update({ where: { id: replacement.id }, data: { sortOrder, isPrimary: sortOrder === 0 } });
      }
      if (image.product.status === ProductStatus.ACTIVE) await this.markForReview(tx, productId);
    });
    await this.storage.delete(image.key);
    return { removed: true };
  }

  async replaceImage(productId: string, imageId: string, file: Express.Multer.File, user: JwtPayload) {
    const image = await this.prisma.productImage.findFirst({ where: { id: imageId, productId }, include: { product: { select: { sellerProfileId: true, status: true } } } });
    if (!image) throw new NotFoundException('Product image not found.');
    await this.assertOwnership(image.product.sellerProfileId, user);
    this.assertEditableStatus(image.product.status);
    const uploaded = await this.storage.upload(file, user.sub, 'origin/products');
    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const currentCount = await tx.productImage.count({ where: { productId } });
        if (currentCount > 4) throw new BadRequestException('A product can have at most 4 images.');
        const result = await tx.productImage.update({ where: { id: imageId }, data: { url: uploaded.url, key: uploaded.key, altText: file.originalname.slice(0, 200) } });
        if (image.product.status === ProductStatus.ACTIVE) await this.markForReview(tx, productId);
        return result;
      });
      await this.storage.delete(image.key);
      return updated;
    } catch (error) {
      await this.storage.delete(uploaded.key);
      throw error;
    }
  }

  async reorderImages(productId: string, imageIds: string[], user: JwtPayload) {
    const product = await this.prisma.product.findUnique({ where: { id: productId }, select: { sellerProfileId: true, status: true, images: { select: { id: true } } } });
    if (!product) throw new NotFoundException('Product not found.');
    await this.assertOwnership(product.sellerProfileId, user);
    this.assertEditableStatus(product.status);
    if (imageIds.length !== product.images.length || new Set(imageIds).size !== imageIds.length || product.images.some(({ id }) => !imageIds.includes(id))) {
      throw new BadRequestException('Image order must include every product image exactly once.');
    }
    return this.prisma.$transaction(async (tx) => {
      for (const [sortOrder, id] of imageIds.entries()) {
        await tx.productImage.update({ where: { id }, data: { sortOrder, isPrimary: sortOrder === 0 } });
      }
      if (product.status === ProductStatus.ACTIVE) await this.markForReview(tx, productId);
      return tx.productImage.findMany({ where: { productId }, orderBy: { sortOrder: 'asc' } });
    });
  }

  async listCategories() {
    return this.prisma.category.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: { id: true, name: true, slug: true, description: true, parentId: true } });
  }

  async listBrands() {
    return this.prisma.brand.findMany({ where: { isActive: true }, orderBy: { name: 'asc' }, select: { id: true, name: true, slug: true, country: true } });
  }

  /**
   * Returns distinct filter facets for active, APPROVED-seller products.
   * Certifications: distinct values from Product.certifications string[].
   * Origins: distinct countryOfOrigin values.
   * SellerTypes: distinct sellerType values from sellers that have active products.
   */
  async listFacets() {
    const [origins, certRows, sellerTypeRows] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where: { status: ProductStatus.ACTIVE, seller: { isActive: true, verificationStatus: 'APPROVED' } },
        select: { countryOfOrigin: true },
        distinct: ['countryOfOrigin'],
        orderBy: { countryOfOrigin: 'asc' },
      }),
      // Prisma does not support unnesting array columns natively; use raw SQL to get distinct certifications.
      this.prisma.$queryRaw<Array<{ cert: string }>>`
        SELECT DISTINCT unnest(p."certifications") AS cert
        FROM "Product" p
        JOIN "SellerProfile" s ON s."id" = p."sellerProfileId"
        WHERE p."status" = 'ACTIVE' AND s."isActive" = TRUE AND s."verificationStatus" = 'APPROVED'
          AND array_length(p."certifications", 1) > 0
        ORDER BY cert ASC
      `,
      this.prisma.sellerProfile.findMany({
        where: {
          isActive: true,
          verificationStatus: 'APPROVED',
          products: { some: { status: ProductStatus.ACTIVE } },
        },
        select: { sellerType: true },
        distinct: ['sellerType'],
        orderBy: { sellerType: 'asc' },
      }),
    ]);
    return {
      origins: origins.map((item) => item.countryOfOrigin).filter(Boolean),
      certifications: certRows.map((row) => row.cert),
      sellerTypes: sellerTypeRows.map((item) => item.sellerType),
    };
  }

  async create(dto: CreateProductDto, user: JwtPayload) {
    const supplier = await this.getSupplierOrThrow(user);
    if (dto.categoryId && !await this.prisma.category.findFirst({ where: { id: dto.categoryId, isActive: true }, select: { id: true } })) {
      throw new BadRequestException('Select an active product category.');
    }
    if (dto.brandId && !await this.prisma.brand.findFirst({ where: { id: dto.brandId, isActive: true }, select: { id: true } })) {
      throw new BadRequestException('Select an active ORIGIN brand.');
    }
    const priceMinor = toMinorUnits(dto.wholesalePrice, dto.priceCurrency);
    const retailPriceMinorUnits = dto.retailPrice ? toMinorUnits(dto.retailPrice, dto.priceCurrency) : undefined;
    const artisanStory = dto.artisanStory || dto.listingDetails
      ? { ...(dto.artisanStory ?? {}), ...(dto.listingDetails ? { listingDetails: dto.listingDetails } : {}) }
      : undefined;

    const product = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          sellerProfileId: supplier.id,
          categoryId: dto.categoryId,
          brandId: dto.brandId,
          name: dto.name,
          slug: slugify(dto.name),
          description: dto.description,
          artisanStory: artisanStory as import('@prisma/client').Prisma.InputJsonObject | undefined,
          countryOfOrigin: dto.countryOfOrigin,
          retailPriceMinorUnits,
          wholesalePriceMinorUnits: priceMinor,
          priceCurrency: dto.priceCurrency,
          moq: dto.moq,
          packagingInfo: dto.packagingInfo,
          weightGrams: dto.weightGrams,
          productionLeadDays: dto.productionLeadDays,
          certifications: (dto.certificationRecords ?? []).map((item) => item.name),
          status: ProductStatus.DRAFT,
        },
      });
      await tx.inventory.create({
        data: { productId: p.id, quantityOnHand: dto.initialStock },
      });
      if (dto.attributes?.length) await tx.productAttribute.createMany({ data: this.attributeRows(p.id, dto.attributes) });
      if (dto.variants?.length) {
        await tx.productVariant.createMany({ data: dto.variants.map((variant) => this.variantRow(p.id, variant, dto.priceCurrency, dto.moq)) });
      }
      if (dto.certificationRecords?.length) {
        await tx.productCertification.createMany({ data: dto.certificationRecords.map((item) => ({ productId: p.id, name: item.name.trim(), issuedBy: item.issuedBy?.trim() || null, documentUrl: item.documentUrl?.trim() || null })) });
      }
      return p;
    });

    return product;
  }

  async findAll(query: QueryProductsDto) {
    const { page, limit, sortBy, sortDir, q, categoryId, supplierId, origin, maxPrice, minPrice, maxMoq, minMoq, inventoryStatus, certifications, sellerTypes } = query;
    const skip = (page - 1) * limit;

    // Public endpoint always restricts to ACTIVE products from APPROVED active sellers.
    const sellerWhere: Record<string, unknown> = { isActive: true, verificationStatus: 'APPROVED' };
    if (sellerTypes?.length) {
      sellerWhere['sellerType'] = { in: sellerTypes };
    }

    const where: Record<string, unknown> = {
      status: ProductStatus.ACTIVE,
      seller: sellerWhere,
      ...(categoryId && { categoryId }),
      ...(supplierId && { sellerProfileId: supplierId }),
      ...(origin && { countryOfOrigin: { contains: origin, mode: 'insensitive' } }),
      ...(maxMoq !== undefined && { moq: { lte: maxMoq } }),
      ...(minMoq !== undefined && maxMoq !== undefined
        ? { moq: { gte: minMoq, lte: maxMoq } }
        : minMoq !== undefined
          ? { moq: { gte: minMoq } }
          : maxMoq !== undefined
            ? { moq: { lte: maxMoq } }
            : {}),
      ...(q && {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      }),
      ...(certifications?.length && {
        certifications: { hasSome: certifications },
      }),
    };

    // Price filters (convert major units → minor units)
    if (minPrice !== undefined || maxPrice !== undefined) {
      const priceFilter: Record<string, bigint> = {};
      if (minPrice !== undefined) priceFilter['gte'] = BigInt(Math.round(minPrice * 100));
      if (maxPrice !== undefined) priceFilter['lte'] = BigInt(Math.round(maxPrice * 100));
      where['wholesalePriceMinorUnits'] = priceFilter;
    }

    // Inventory status filter
    if (inventoryStatus === 'in_stock') {
      where['inventory'] = { is: { quantityOnHand: { gt: 0 } } };
    } else if (inventoryStatus === 'out_of_stock') {
      where['inventory'] = { is: { quantityOnHand: 0 } };
    }

    if (sortBy === 'rating' || sortBy === 'popular') {
      const candidates = await this.prisma.product.findMany({ where, select: { id: true, createdAt: true } });
      const ratingRows = candidates.length ? await this.prisma.review.groupBy({
        by: ['productId'],
        where: { productId: { in: candidates.map((item) => item.id) } },
        _avg: { rating: true },
        _count: { _all: true },
      }) : [];
      const ratings = new Map(ratingRows.map((item) => [item.productId, { averageRating: item._avg.rating, count: item._count._all }]));
      const direction = sortDir === 'asc' ? 1 : -1;
      const orderedIds = [...candidates].sort((left, right) => {
        const leftScore = sortBy === 'popular' ? (ratings.get(left.id)?.count ?? 0) : (ratings.get(left.id)?.averageRating ?? -1);
        const rightScore = sortBy === 'popular' ? (ratings.get(right.id)?.count ?? 0) : (ratings.get(right.id)?.averageRating ?? -1);
        return (leftScore - rightScore) * direction || (right.createdAt.getTime() - left.createdAt.getTime());
      }).map((item) => item.id);
      const pageIds = orderedIds.slice(skip, skip + limit);
      const pageItems = pageIds.length ? await this.prisma.product.findMany({
        where: { ...where, id: { in: pageIds } },
        include: {
          images: { where: { isPrimary: true }, take: 1 },
          seller: { select: { id: true, slug: true, businessName: true, displayName: true, country: true, verificationStatus: true } },
          brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          inventory: { select: { quantityOnHand: true, quantityReserved: true } },
          _count: { select: { reviews: true } },
        },
      }) : [];
      const byId = new Map(pageItems.map((item) => [item.id, item]));
      return {
        items: pageIds.flatMap((id) => { const item = byId.get(id); return item ? [{ ...item, rating: ratings.get(id) ?? { averageRating: null, count: 0 } }] : []; }),
        total: candidates.length,
        page,
        limit,
        totalPages: Math.ceil(candidates.length / limit),
      };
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
          seller: { select: { id: true, slug: true, businessName: true, displayName: true, country: true, verificationStatus: true } },
          brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          inventory: { select: { quantityOnHand: true, quantityReserved: true } },
          _count: { select: { reviews: true } },
        },
      }),
      this.prisma.product.count({ where }),
    ]);

    const ratings = items.length ? await this.prisma.review.groupBy({
      by: ['productId'],
      where: { productId: { in: items.map((item) => item.id) } },
      _avg: { rating: true },
      _count: { _all: true },
    }) : [];
    const ratingByProduct = new Map(ratings.map((rating) => [rating.productId, { averageRating: rating._avg.rating, count: rating._count._all }]));

    return {
      items: items.map((item) => ({ ...item, rating: ratingByProduct.get(item.id) ?? { averageRating: null, count: 0 } })),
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
            id: true, slug: true, businessName: true, displayName: true, country: true,
            verificationStatus: true, isActive: true, description: true, city: true,
          },
        },
        category: true,
        brand: { select: { id: true, name: true, slug: true, logoUrl: true, country: true } },
        inventory: true,
        attributes: true,
        variants: true,
        certificationRecords: true,
      },
    });
    if (!product || product.status === ProductStatus.ARCHIVED ||
        (product.status === ProductStatus.ACTIVE && (!product.seller.isActive || product.seller.verificationStatus !== 'APPROVED'))) {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  async findPublicOne(id: string) {
    const product = await this.findOne(id);
    if (product.status !== ProductStatus.ACTIVE || !product.seller.isActive || product.seller.verificationStatus !== 'APPROVED') {
      throw new NotFoundException('Product not found.');
    }
    return product;
  }

  async update(id: string, dto: UpdateProductDto, user: JwtPayload) {
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);
    if (dto.categoryId && !await this.prisma.category.findFirst({ where: { id: dto.categoryId, isActive: true }, select: { id: true } })) {
      throw new BadRequestException('Select an active product category.');
    }
    if (dto.brandId && !await this.prisma.brand.findFirst({ where: { id: dto.brandId, isActive: true }, select: { id: true } })) {
      throw new BadRequestException('Select an active ORIGIN brand.');
    }

    const updateData: Record<string, unknown> = {};
    if (dto.name !== undefined) updateData['name'] = dto.name;
    if (dto.description !== undefined) updateData['description'] = dto.description;
    if (dto.categoryId !== undefined) updateData['categoryId'] = dto.categoryId;
    if (dto.brandId !== undefined) updateData['brandId'] = dto.brandId;
    if (dto.artisanStory !== undefined || dto.listingDetails !== undefined) {
      const oldStory = product.artisanStory && typeof product.artisanStory === 'object' && !Array.isArray(product.artisanStory)
        ? product.artisanStory as Record<string, unknown> : {};
      const oldListing = oldStory['listingDetails'] && typeof oldStory['listingDetails'] === 'object' && !Array.isArray(oldStory['listingDetails'])
        ? oldStory['listingDetails'] as Record<string, unknown> : {};
      updateData['artisanStory'] = {
        ...oldStory,
        ...(dto.artisanStory ?? {}),
        ...(dto.listingDetails !== undefined ? { listingDetails: { ...oldListing, ...dto.listingDetails } } : {}),
      } as import('@prisma/client').Prisma.InputJsonObject;
    }
    if (dto.wholesalePrice !== undefined && dto.priceCurrency !== undefined) {
      updateData['wholesalePriceMinorUnits'] = toMinorUnits(dto.wholesalePrice, dto.priceCurrency);
      updateData['priceCurrency'] = dto.priceCurrency;
    }
    if (dto.retailPrice !== undefined && dto.priceCurrency !== undefined) updateData['retailPriceMinorUnits'] = dto.retailPrice ? toMinorUnits(dto.retailPrice, dto.priceCurrency) : null;
    if (dto.moq !== undefined) updateData['moq'] = dto.moq;
    if (dto.productionLeadDays !== undefined) updateData['productionLeadDays'] = dto.productionLeadDays;
    if (dto.countryOfOrigin !== undefined) updateData['countryOfOrigin'] = dto.countryOfOrigin;
    if (dto.packagingInfo !== undefined) updateData['packagingInfo'] = dto.packagingInfo;
    if (dto.weightGrams !== undefined) updateData['weightGrams'] = dto.weightGrams;
    if (dto.certificationRecords !== undefined) updateData['certifications'] = dto.certificationRecords.map((item) => item.name);

    const productDetailsChanged = Object.keys(updateData).length > 0 || dto.attributes !== undefined || dto.variants !== undefined || dto.certificationRecords !== undefined;
    if (productDetailsChanged && (product.status === ProductStatus.ACTIVE || (product.status === ProductStatus.DRAFT && product.rejectionReason))) {
      updateData['status'] = ProductStatus.DRAFT;
      updateData['publishedAt'] = null;
      updateData['rejectionReason'] = null;
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({ where: { id }, data: updateData });
      if (dto.initialStock !== undefined) {
        const rows = await tx.$queryRaw<{ id: string; quantityReserved: number; quantityOnHand: number }[]>`
          SELECT id, "quantityReserved", "quantityOnHand" FROM "Inventory" WHERE "productId" = ${id} FOR UPDATE
        `;
        const inventory = rows[0];
        if (!inventory) throw new NotFoundException('Inventory not found.');
        if (dto.initialStock < inventory.quantityReserved) throw new BadRequestException('Stock cannot be set below the quantity already reserved.');
        await tx.inventory.update({ where: { id: inventory.id }, data: { quantityOnHand: dto.initialStock } });
        if (dto.initialStock !== inventory.quantityOnHand) {
          await tx.inventoryAdjustment.create({ data: { inventoryId: inventory.id, delta: dto.initialStock - inventory.quantityOnHand, reason: 'SELLER_STOCK_UPDATE', adjustedBy: user.sub } });
        }
      }
      if (dto.attributes !== undefined) {
        await tx.productAttribute.deleteMany({ where: { productId: id } });
        if (dto.attributes.length) await tx.productAttribute.createMany({ data: this.attributeRows(id, dto.attributes) });
      }
      if (dto.variants !== undefined) {
        await tx.productVariant.deleteMany({ where: { productId: id } });
        if (dto.variants.length) await tx.productVariant.createMany({ data: dto.variants.map((variant) => this.variantRow(id, variant, dto.priceCurrency ?? product.priceCurrency, dto.moq ?? product.moq)) });
      }
      if (dto.certificationRecords !== undefined) {
        await tx.productCertification.deleteMany({ where: { productId: id } });
        if (dto.certificationRecords.length) await tx.productCertification.createMany({ data: dto.certificationRecords.map((item) => ({ productId: id, name: item.name.trim(), issuedBy: item.issuedBy?.trim() || null, documentUrl: item.documentUrl?.trim() || null })) });
      }
      return updated;
    });
  }

  async publish(id: string, user: JwtPayload) {
    await this.verificationPolicy.requireEmailVerified(user.sub);
    await this.verificationPolicy.requireSellerApproved(user.sub);
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);

    if (product.status !== ProductStatus.DRAFT && product.status !== ProductStatus.REJECTED) {
      throw new BadRequestException('Only draft or rejected products can be submitted for approval.');
    }
    if (!product.images.length) throw new BadRequestException('Add at least one product image before submitting for approval.');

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
    const supplier = await this.getSupplierOrThrow(user);
    const { page, limit, q, status, sortBy, sortDir, inventoryStatus, reviewState } = query;
    const skip = (page - 1) * limit;
    const where: Prisma.ProductWhereInput = {
      sellerProfileId: supplier.id,
      ...(status ? { status: status as ProductStatus } : {}),
      ...(reviewState === 'changes_requested' ? { status: ProductStatus.DRAFT, rejectionReason: { not: null } } : {}),
      ...(reviewState === 'suspended' ? { status: ProductStatus.ARCHIVED, rejectionReason: { contains: 'suspend', mode: 'insensitive' as const } } : {}),
      ...(q ? { OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
      ] } : {}),
      ...(inventoryStatus === 'out_of_stock' ? { inventory: { is: { quantityOnHand: 0 } } } : {}),
      ...(inventoryStatus === 'in_stock' ? { inventory: { is: { quantityOnHand: { gt: 0 } } } } : {}),
    };
    const orderBy = sortBy === 'name' ? { name: sortDir } : sortBy === 'price' ? { wholesalePriceMinorUnits: sortDir } : { updatedAt: sortDir };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: { images: { orderBy: { sortOrder: 'asc' } }, inventory: true, category: { select: { name: true } } },
      }),
      this.prisma.product.count({ where }),
    ]);

    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getMyProduct(id: string, user: JwtPayload) {
    const product = await this.findOne(id);
    await this.assertOwnership(product.sellerProfileId, user);
    return product;
  }

  private assertEditableStatus(status: ProductStatus): void {
    if (status === ProductStatus.PENDING_APPROVAL || status === ProductStatus.ARCHIVED) {
      throw new BadRequestException('This product cannot be edited while it is under review or archived.');
    }
  }

  private async markForReview(tx: Prisma.TransactionClient, productId: string): Promise<void> {
    await tx.product.update({ where: { id: productId }, data: { status: ProductStatus.DRAFT, publishedAt: null, rejectionReason: null } });
  }

  private attributeRows(productId: string, attributes: ProductAttributeInputDto[]) {
    const seen = new Set<string>();
    return attributes.map((attribute) => {
      const name = attribute.name.trim();
      const key = name.toLocaleLowerCase();
      if (seen.has(key)) throw new BadRequestException(`Attribute "${name}" is duplicated.`);
      seen.add(key);
      return { productId, name, value: attribute.value.trim() };
    });
  }

  private variantRow(productId: string, variant: ProductVariantInputDto, defaultCurrency: string, defaultMoq: number) {
    const currency = variant.priceCurrency ?? defaultCurrency;
    return {
      productId,
      name: variant.name.trim(),
      sku: variant.sku?.trim() || null,
      wholesalePriceMinorUnits: variant.wholesalePrice ? toMinorUnits(variant.wholesalePrice, currency) : null,
      retailPriceMinorUnits: variant.retailPrice ? toMinorUnits(variant.retailPrice, currency) : null,
      priceCurrency: currency,
      moq: variant.moq ?? defaultMoq,
      stockQuantity: variant.stockQuantity,
      isActive: variant.isActive ?? true,
    };
  }

  private async getSupplierOrThrow(user: JwtPayload) {
    const supplier = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
    if (!supplier) throw new ForbiddenException('Supplier profile not found.');
    return supplier;
  }

  private async assertOwnership(sellerProfileId: string, user: JwtPayload) {
    if (user.role === UserRole.SUPER_ADMIN || user.role === UserRole.PLATFORM_ADMIN || user.role === UserRole.PRODUCT_ADMIN) return;
    const seller = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
    if (seller?.id !== sellerProfileId) {
      throw new ForbiddenException('You do not have access to this product.');
    }
  }
}
