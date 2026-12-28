import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ProductStatus, UserRole } from '@prisma/client';
import { ProductsService } from '../src/products/products.service';

describe('ProductsService seller listing rules', () => {
  const sellerUser = { sub: 'seller-user', role: UserRole.SELLER } as any;
  let prisma: any;
  let storage: any;
  let verificationPolicy: any;
  let service: ProductsService;

  beforeEach(() => {
    prisma = {
      product: { findUnique: jest.fn(), update: jest.fn() },
      productImage: { findFirst: jest.fn(), count: jest.fn(), update: jest.fn(), findMany: jest.fn() },
      sellerProfile: { findUnique: jest.fn().mockResolvedValue({ id: 'seller-1' }) },
      $transaction: jest.fn(async (run: any) => run(prisma)),
    };
    storage = { upload: jest.fn().mockResolvedValue({ url: 'https://storage/image.webp', key: 'image-key' }), delete: jest.fn() };
    verificationPolicy = { requireEmailVerified: jest.fn(), requireSellerApproved: jest.fn() };
    service = new ProductsService(prisma, storage, verificationPolicy);
  });

  it('rejects the fifth product image before storing it', async () => {
    prisma.product.findUnique.mockResolvedValue({ sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4' }] });

    await expect(service.addImage('product-1', { originalname: 'fifth.webp' } as any, sellerUser))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('accepts the fourth image and assigns it the next order without making it primary', async () => {
    prisma.product.findUnique
      .mockResolvedValueOnce({ sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [{ id: '1' }, { id: '2' }, { id: '3' }] })
      .mockResolvedValueOnce({ status: ProductStatus.DRAFT, images: [{ id: '1' }, { id: '2' }, { id: '3' }] });
    prisma.productImage.create = jest.fn().mockResolvedValue({ id: '4' });

    await service.addImage('product-1', { originalname: 'fourth.webp' } as any, sellerUser);

    expect(prisma.productImage.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ productId: 'product-1', sortOrder: 3, isPrimary: false }),
    }));
  });

  it('marks the first uploaded image as primary', async () => {
    prisma.product.findUnique
      .mockResolvedValueOnce({ sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [] })
      .mockResolvedValueOnce({ status: ProductStatus.DRAFT, images: [] });
    prisma.productImage.create = jest.fn().mockResolvedValue({ id: 'image-1' });

    await service.addImage('product-1', { originalname: 'first.webp' } as any, sellerUser);

    expect(prisma.productImage.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ sortOrder: 0, isPrimary: true }),
    }));
  });

  it('persists image reordering and moves the primary flag with the first item', async () => {
    prisma.product.findUnique.mockResolvedValue({ sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [{ id: 'image-a' }, { id: 'image-b' }] });
    prisma.productImage.findMany.mockResolvedValue([{ id: 'image-b', sortOrder: 0, isPrimary: true }, { id: 'image-a', sortOrder: 1, isPrimary: false }]);

    await service.reorderImages('product-1', ['image-b', 'image-a'], sellerUser);

    expect(prisma.productImage.update).toHaveBeenNthCalledWith(1, { where: { id: 'image-b' }, data: { sortOrder: 0, isPrimary: true } });
    expect(prisma.productImage.update).toHaveBeenNthCalledWith(2, { where: { id: 'image-a' }, data: { sortOrder: 1, isPrimary: false } });
  });

  it('enforces seller ownership before uploading an image', async () => {
    prisma.product.findUnique.mockResolvedValue({ sellerProfileId: 'other-seller', status: ProductStatus.DRAFT, images: [] });
    prisma.sellerProfile.findUnique.mockResolvedValue({ id: 'seller-1' });

    await expect(service.addImage('product-1', { originalname: 'photo.webp' } as any, sellerUser))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('requires an image before a seller can submit a draft for review', async () => {
    verificationPolicy.requireEmailVerified.mockResolvedValue(undefined);
    verificationPolicy.requireSellerApproved.mockResolvedValue(undefined);
    prisma.product.findUnique.mockResolvedValue({ id: 'product-1', sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [], seller: { isActive: true, verificationStatus: 'APPROVED' } });

    await expect(service.publish('product-1', sellerUser)).rejects.toBeInstanceOf(BadRequestException);
    expect(verificationPolicy.requireEmailVerified).toHaveBeenCalledWith('seller-user');
    expect(verificationPolicy.requireSellerApproved).toHaveBeenCalledWith('seller-user');
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it('submits an owned draft with an image after verification gates pass', async () => {
    verificationPolicy.requireEmailVerified.mockResolvedValue(undefined);
    verificationPolicy.requireSellerApproved.mockResolvedValue(undefined);
    prisma.product.findUnique.mockResolvedValue({ id: 'product-1', sellerProfileId: 'seller-1', status: ProductStatus.DRAFT, images: [{ id: 'image-1' }], seller: { isActive: true, verificationStatus: 'APPROVED' } });
    prisma.product.update.mockResolvedValue({ id: 'product-1', status: ProductStatus.PENDING_APPROVAL });

    await expect(service.publish('product-1', sellerUser)).resolves.toEqual({ id: 'product-1', status: ProductStatus.PENDING_APPROVAL });
    expect(prisma.product.update).toHaveBeenCalledWith({ where: { id: 'product-1' }, data: { status: ProductStatus.PENDING_APPROVAL } });
  });
});
