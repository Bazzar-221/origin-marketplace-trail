import {
  Injectable, NotFoundException, BadRequestException, ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrCreateCart(user: JwtPayload) {
    const buyer = await this.getBuyerOrThrow(user);

    let cart = await this.prisma.cart.findFirst({
      where: { buyerProfileId: buyer.id },
      include: {
        items: {
          include: {
            product: {
              include: {
                images: { where: { isPrimary: true }, take: 1 },
                variants: { select: { id: true, name: true, sku: true } },
                seller: { select: { businessName: true } },
                inventory: { select: { quantityOnHand: true, quantityReserved: true } },
              },
            },
          },
        },
      },
    });

    if (!cart) {
      cart = await this.prisma.cart.create({
        data: { buyerProfileId: buyer.id },
        include: {
          items: {
            include: {
              product: {
                include: {
                  images: { where: { isPrimary: true }, take: 1 },
                  variants: { select: { id: true, name: true, sku: true } },
                  seller: { select: { businessName: true } },
                  inventory: { select: { quantityOnHand: true, quantityReserved: true } },
                },
              },
            },
          },
        },
      });
    }

    return cart;
  }

  async addItem(user: JwtPayload, productId: string, quantity: number, variantId?: string) {
    const buyer = await this.getBuyerOrThrow(user);
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { inventory: true, seller: { select: { isActive: true, verificationStatus: true } } },
    });

    if (!product || product.status !== 'ACTIVE' || !product.seller.isActive || product.seller.verificationStatus !== 'APPROVED') {
      throw new NotFoundException('Product not found or not available.');
    }
    if (quantity < product.moq) {
      throw new BadRequestException(
        `Quantity ${quantity} is below minimum order quantity of ${product.moq}.`,
      );
    }

    const available = (product.inventory?.quantityOnHand ?? 0) - (product.inventory?.quantityReserved ?? 0);
    if (available < quantity) {
      throw new BadRequestException(`Only ${available} units available.`);
    }

    const cart = await this.getOrCreateCart(user);

    // Check if item already in cart
    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_productId_variantId: { cartId: cart.id, productId, variantId: variantId ?? '' } },
    });

    if (existing) {
      return this.prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: existing.quantity + quantity },
      });
    }

    return this.prisma.cartItem.create({
      data: { cartId: cart.id, productId, variantId, quantity },
    });
  }

  async updateItem(user: JwtPayload, itemId: string, quantity: number) {
    const buyer = await this.getBuyerOrThrow(user);
    const cart = await this.prisma.cart.findFirst({ where: { buyerProfileId: buyer.id } });
    if (!cart) throw new NotFoundException('Cart not found.');

    const item = await this.prisma.cartItem.findFirst({
      where: { id: itemId, cartId: cart.id },
    });
    if (!item) throw new NotFoundException('Cart item not found.');

    if (quantity === 0) {
      await this.prisma.cartItem.delete({ where: { id: itemId } });
      return { removed: true };
    }

    return this.prisma.cartItem.update({ where: { id: itemId }, data: { quantity } });
  }

  async removeItem(user: JwtPayload, itemId: string) {
    const buyer = await this.getBuyerOrThrow(user);
    const cart = await this.prisma.cart.findFirst({ where: { buyerProfileId: buyer.id } });
    if (!cart) throw new NotFoundException('Cart not found.');

    const item = await this.prisma.cartItem.findFirst({ where: { id: itemId, cartId: cart.id } });
    if (!item) throw new NotFoundException('Cart item not found.');

    await this.prisma.cartItem.delete({ where: { id: itemId } });
    return { removed: true };
  }

  private async getBuyerOrThrow(user: JwtPayload) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId: user.sub } });
    if (buyer) return buyer;

    if (user.role === 'SELLER') {
      const seller = await this.prisma.sellerProfile.findUnique({ where: { userId: user.sub } });
      if (seller) {
        const create = {
          userId: user.sub,
          displayName: seller.displayName ?? seller.businessName,
          phone: seller.phone,
          country: seller.country,
        };
        try {
          return await this.prisma.buyerProfile.upsert({
            where: { userId: user.sub },
            create,
            update: {},
          });
        } catch (error) {
          // A concurrent request may win profile creation on Prisma versions
          // that cannot delegate this upsert to PostgreSQL. Re-read only when
          // the unique key now exists; propagate every unrelated DB error.
          const code = error && typeof error === 'object' && 'code' in error
            ? (error as { code?: unknown }).code
            : undefined;
          if (code === 'P2002') {
            const concurrentBuyer = await this.prisma.buyerProfile.findUnique({
              where: { userId: user.sub },
            });
            if (concurrentBuyer) return concurrentBuyer;
          }
          throw error;
        }
      }
    }
    throw new ForbiddenException('Buyer profile not found.');
  }
}
