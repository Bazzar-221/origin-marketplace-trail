import { UserRole } from '@prisma/client';
import { CartService } from '../src/cart/cart.service';

describe('CartService multi-role buyer profile access', () => {
  const buyer = { id: 'buyer-profile-1', userId: 'user-1' };
  const cart = { id: 'cart-1', buyerProfileId: buyer.id, items: [] };
  const product = {
    id: 'product-1',
    sellerProfileId: 'different-seller',
    status: 'ACTIVE',
    moq: 1,
    inventory: { quantityOnHand: 8, quantityReserved: 0 },
    seller: { isActive: true, verificationStatus: 'APPROVED' },
  };
  let prisma: any;
  let service: CartService;

  beforeEach(() => {
    prisma = {
      buyerProfile: {
        findUnique: jest.fn().mockResolvedValue(buyer),
        upsert: jest.fn().mockResolvedValue(buyer),
      },
      sellerProfile: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'seller-profile-1', displayName: 'Maker', businessName: 'Maker Shop', country: 'ET', phone: null,
        }),
      },
      cart: { findFirst: jest.fn().mockResolvedValue(cart), create: jest.fn() },
      product: { findUnique: jest.fn().mockResolvedValue(product) },
      cartItem: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'item-1', productId: product.id, quantity: 1 }),
        update: jest.fn(),
      },
    };
    service = new CartService(prisma);
  });

  async function addFor(role: UserRole, sub = 'user-1') {
    return service.addItem({ sub, email: 'private@example.test', role, jti: 'test' }, product.id, 1);
  }

  it('lets a SELLER add another seller’s item when its BuyerProfile already exists', async () => {
    await expect(addFor(UserRole.SELLER)).resolves.toMatchObject({ productId: product.id });
    expect(prisma.buyerProfile.upsert).not.toHaveBeenCalled();
    expect(prisma.cartItem.create).toHaveBeenCalled();
  });

  it('creates and uses a separate buyer profile for a SELLER without changing the role', async () => {
    prisma.buyerProfile.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(buyer);

    await expect(addFor(UserRole.SELLER)).resolves.toMatchObject({ productId: product.id });
    expect(prisma.buyerProfile.upsert).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      create: {
        userId: 'user-1', displayName: 'Maker', phone: null, country: 'ET',
      },
      update: {},
    });
  });

  it('lets an ARTISAN seller account add an item from another seller', async () => {
    prisma.buyerProfile.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(buyer);

    await expect(addFor(UserRole.SELLER, 'artisan-user')).resolves.toMatchObject({ productId: product.id });
    expect(prisma.buyerProfile.upsert).toHaveBeenCalledTimes(1);
    expect(prisma.cartItem.create).toHaveBeenCalled();
  });

  it('lets an individual or business BUYER add an item using the existing buyer profile', async () => {
    await expect(addFor(UserRole.BUYER)).resolves.toMatchObject({ productId: product.id });
    expect(prisma.buyerProfile.upsert).not.toHaveBeenCalled();
    expect(prisma.cartItem.create).toHaveBeenCalled();
  });

  it('uses upsert under concurrent requests and recovers a unique-key race by rereading', async () => {
    prisma.buyerProfile.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValue(buyer);
    prisma.buyerProfile.upsert.mockRejectedValueOnce({ code: 'P2002' });

    await expect(Promise.all([
      service.getOrCreateCart({ sub: 'seller-user', email: 'seller@example.test', role: UserRole.SELLER, jti: 'one' }),
      service.getOrCreateCart({ sub: 'seller-user', email: 'seller@example.test', role: UserRole.SELLER, jti: 'two' }),
    ])).resolves.toHaveLength(2);
    expect(prisma.buyerProfile.upsert).toHaveBeenCalledTimes(2);
    expect(prisma.buyerProfile.findUnique).toHaveBeenCalledWith({ where: { userId: 'seller-user' } });
    expect(prisma.buyerProfile.create).toBeUndefined();
  });
});
