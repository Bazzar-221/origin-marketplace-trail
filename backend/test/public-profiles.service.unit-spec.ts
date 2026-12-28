import { PublicProfilesService } from '../src/public-profiles/public-profiles.service';

describe('PublicProfilesService', () => {
  let prisma: any;
  let service: PublicProfilesService;

  beforeEach(() => {
    prisma = {
      sellerProfile: { findFirst: jest.fn() },
      brand: { findFirst: jest.fn() },
      review: { aggregate: jest.fn().mockResolvedValue({ _avg: { rating: 4 }, _count: { _all: 7 } }), groupBy: jest.fn().mockResolvedValue([]) },
      product: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    service = new PublicProfilesService(prisma);
  });

  it('returns only public seller fields and keeps product review aggregates separate', async () => {
    prisma.sellerProfile.findFirst.mockResolvedValue({
      id: 'seller-1', slug: 'weaver', businessName: 'Weaver Cooperative', verificationStatus: 'APPROVED',
      isActive: true, createdAt: new Date('2024-01-01'), _count: { products: 3, followers: 2 },
    });

    const result = await service.sellerStorefront('weaver');

    expect(prisma.sellerProfile.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { slug: 'weaver', isActive: true, verificationStatus: 'APPROVED' },
    }));
    expect(prisma.sellerProfile.findFirst.mock.calls[0][0].select.phone).toBeUndefined();
    expect(result).toMatchObject({ verifiedSeller: true, activeProductCount: 3, sellerRating: null, productReviewSummary: { averageRating: 4, count: 7 } });
  });

  it('limits public seller product queries to approved listings and approved sellers', async () => {
    prisma.sellerProfile.findFirst.mockResolvedValue({ id: 'seller-1' });

    await service.sellerProducts('weaver', { page: 2, limit: 10, q: 'basket', categoryId: 'cat-1', sort: 'price_asc' });

    expect(prisma.product.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: 'ACTIVE', sellerProfileId: 'seller-1', seller: { isActive: true, verificationStatus: 'APPROVED' }, categoryId: 'cat-1' }),
      skip: 10, take: 10, orderBy: { wholesalePriceMinorUnits: 'asc' },
    }));
  });

  it('upserts follows idempotently and counts persistent followers', async () => {
    prisma.sellerProfile.findFirst.mockResolvedValue({ id: 'seller-1' });
    prisma.$queryRaw.mockResolvedValue([{ count: 2n }]);

    await expect(service.follow('buyer-1', 'seller-1')).resolves.toEqual({ following: true, followerCount: 2 });
    await service.follow('buyer-1', 'seller-1');

    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
  });
});
