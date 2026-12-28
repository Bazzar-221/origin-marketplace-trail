import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma, ProductStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

type ProductQuery = {
  page?: number;
  limit?: number;
  q?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  sort?: 'newest' | 'price_asc' | 'price_desc';
};

@Injectable()
export class PublicProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async sellerStorefront(slug: string, viewerId?: string) {
    const seller = await this.prisma.sellerProfile.findFirst({
      where: { slug, isActive: true, verificationStatus: 'APPROVED' },
      select: {
        id: true, slug: true, businessName: true, displayName: true, description: true,
        country: true, region: true, city: true, logoUrl: true, bannerUrl: true,
        storyTitle: true, storyBody: true, craftingTechniques: true, materialsUsed: true,
        sellerType: true, verificationStatus: true, verifiedAt: true, createdAt: true,
        _count: { select: { products: { where: { status: ProductStatus.ACTIVE } }, followers: true } },
      },
    });
    if (!seller) throw new NotFoundException('Seller storefront not found.');
    const [isFollowing, productReviews] = await Promise.all([
      viewerId ? this.prisma.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "SellerFollow" WHERE "userId" = ${viewerId} AND "sellerProfileId" = ${seller.id} LIMIT 1` : null,
      this.prisma.review.aggregate({ where: { product: { sellerProfileId: seller.id, status: ProductStatus.ACTIVE } }, _avg: { rating: true }, _count: { _all: true } }),
    ]);
    return {
      ...seller,
      verifiedSeller: seller.verificationStatus === 'APPROVED',
      activeProductCount: seller._count.products,
      followerCount: seller._count.followers,
      isFollowing: Boolean(isFollowing?.length),
      // These are product review aggregates; seller reviews do not exist in the current schema.
      productReviewSummary: { averageRating: productReviews._avg.rating, count: productReviews._count._all },
      sellerRating: null,
    };
  }

  async sellerProducts(slug: string, query: ProductQuery) {
    const seller = await this.prisma.sellerProfile.findFirst({ where: { slug, isActive: true, verificationStatus: 'APPROVED' }, select: { id: true } });
    if (!seller) throw new NotFoundException('Seller storefront not found.');
    return this.productPage(seller.id, undefined, query);
  }

  async sellerReviews(slug: string, page = 1, limit = 20) {
    const seller = await this.prisma.sellerProfile.findFirst({ where: { slug, isActive: true, verificationStatus: 'APPROVED' }, select: { id: true } });
    if (!seller) throw new NotFoundException('Seller storefront not found.');
    // Product reviews remain separate and cannot be presented as seller reviews.
    return { items: [], total: 0, page, limit, totalPages: 0 };
  }

  async brand(slug: string) {
    const brand = await this.prisma.brand.findFirst({
      where: { slug, isActive: true },
      select: { id: true, slug: true, name: true, description: true, logoUrl: true, country: true, createdAt: true, _count: { select: { products: { where: { status: ProductStatus.ACTIVE, seller: { isActive: true, verificationStatus: 'APPROVED' } } } } } },
    });
    if (!brand) throw new NotFoundException('Brand not found.');
    return { ...brand, verified: false, activeProductCount: brand._count.products, owner: null, story: null };
  }

  async brandProducts(slug: string, query: ProductQuery) {
    const brand = await this.prisma.brand.findFirst({ where: { slug, isActive: true }, select: { id: true } });
    if (!brand) throw new NotFoundException('Brand not found.');
    return this.productPage(undefined, brand.id, query);
  }

  async artisan(slug: string) {
    // There is no distinct public Artisan/Maker model yet. Seller and product story text
    // cannot safely be used as an identity record or as proof of artisan verification.
    throw new NotFoundException(`Maker profile "${slug}" is not available.`);
  }

  async following(userId: string) {
    return this.prisma.$queryRaw<Array<{ id: string; slug: string | null; businessName: string; logoUrl: string | null; country: string; followedAt: Date }>>`
      SELECT seller."id", seller."slug", seller."businessName", seller."logoUrl", seller."country", follow."createdAt" AS "followedAt"
      FROM "SellerFollow" follow
      JOIN "SellerProfile" seller ON seller."id" = follow."sellerProfileId"
      WHERE follow."userId" = ${userId} AND seller."isActive" = TRUE AND seller."verificationStatus" = 'APPROVED'
      ORDER BY follow."createdAt" DESC`;
  }

  async follow(userId: string, sellerId: string) {
    const seller = await this.prisma.sellerProfile.findFirst({ where: { id: sellerId, isActive: true, verificationStatus: 'APPROVED' }, select: { id: true } });
    if (!seller) throw new NotFoundException('Seller storefront not found.');
    await this.prisma.$executeRaw`INSERT INTO "SellerFollow" ("id", "userId", "sellerProfileId") VALUES (${randomUUID()}, ${userId}, ${sellerId}) ON CONFLICT ("userId", "sellerProfileId") DO NOTHING`;
    const counts = await this.prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS "count" FROM "SellerFollow" WHERE "sellerProfileId" = ${sellerId}`;
    return { following: true, followerCount: Number(counts[0]?.count ?? 0) };
  }

  async unfollow(userId: string, sellerId: string) {
    await this.prisma.$executeRaw`DELETE FROM "SellerFollow" WHERE "userId" = ${userId} AND "sellerProfileId" = ${sellerId}`;
    const counts = await this.prisma.$queryRaw<Array<{ count: bigint }>>`SELECT COUNT(*)::bigint AS "count" FROM "SellerFollow" WHERE "sellerProfileId" = ${sellerId}`;
    return { following: false, followerCount: Number(counts[0]?.count ?? 0) };
  }

  private async productPage(sellerProfileId: string | undefined, brandId: string | undefined, query: ProductQuery) {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const limit = Math.min(48, Math.max(1, Math.floor(query.limit ?? 20)));
    const where: Prisma.ProductWhereInput = {
      status: ProductStatus.ACTIVE,
      seller: { isActive: true, verificationStatus: 'APPROVED' },
      ...(sellerProfileId ? { sellerProfileId } : {}), ...(brandId ? { brandId } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.q ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { description: { contains: query.q, mode: 'insensitive' } }] } : {}),
      ...(query.minPrice !== undefined ? { wholesalePriceMinorUnits: { gte: BigInt(Math.round(query.minPrice * 100)), ...(query.maxPrice !== undefined ? { lte: BigInt(Math.round(query.maxPrice * 100)) } : {}) } } : query.maxPrice !== undefined ? { wholesalePriceMinorUnits: { lte: BigInt(Math.round(query.maxPrice * 100)) } } : {}),
      ...(query.minRating !== undefined ? { reviews: { some: { rating: { gte: query.minRating } } } } : {}),
    };
    const orderBy: Prisma.ProductOrderByWithRelationInput = query.sort === 'price_asc'
      ? { wholesalePriceMinorUnits: 'asc' }
      : query.sort === 'price_desc' ? { wholesalePriceMinorUnits: 'desc' } : { createdAt: 'desc' };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({ where, orderBy, skip: (page - 1) * limit, take: limit, include: {
        images: { where: { isPrimary: true }, take: 1 }, category: { select: { id: true, name: true, slug: true } },
        brand: { select: { id: true, name: true, slug: true, logoUrl: true } },
        seller: { select: { id: true, slug: true, businessName: true, displayName: true, verificationStatus: true } },
        _count: { select: { reviews: true } },
      } }),
      this.prisma.product.count({ where }),
    ]);
    const ratings = items.length ? await this.prisma.review.groupBy({ by: ['productId'], where: { productId: { in: items.map((item) => item.id) } }, _avg: { rating: true }, _count: { _all: true } }) : [];
    const ratingByProduct = new Map(ratings.map((rating) => [rating.productId, { averageRating: rating._avg.rating, count: rating._count._all }]));
    return { items: items.map((item) => ({ ...item, rating: ratingByProduct.get(item.id) ?? { averageRating: null, count: 0 } })), total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
