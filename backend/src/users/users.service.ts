import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { StorageService, UploadResult } from '../storage/storage.service';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { BuyerType, Prisma, SellerType, UserRole } from '@prisma/client';
import 'multer';

export interface MeProfile {
  id: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  status: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  displayName: string;
  country: string;
  phone: string | null;
  buyerType: BuyerType | null;
  businessName: string | null;
  businessType: string | null;
  sellerProfile: Record<string, unknown> | null;
  businessProfile: Record<string, unknown> | null;
  addresses: Array<Record<string, unknown>>;
  preferences: Record<string, unknown>;
}

export type UpdateUserProfile = Partial<{
  displayName: string;
  businessName: string;
  country: string;
  phone: string;
  description: string;
  city: string;
  region: string;
  websiteUrl: string;
  slug: string;
  businessType: string;
  preferences: Record<string, unknown>;
  artisanDetails: Record<string, unknown>;
}>;

export type AddressInput = {
  label?: string;
  recipientName: string;
  street: string;
  city: string;
  region?: string;
  postalCode?: string;
  country: string;
  phone?: string;
  isDefault?: boolean;
};

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async getMe(userId: string): Promise<MeProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        roles: true,
        status: true,
        emailVerified: true,
        avatarUrl: true,
        createdAt: true,
        updatedAt: true,
        preferences: true,
        buyerProfile: {
          select: {
            displayName: true, country: true, phone: true, buyerType: true,
            businessProfile: true,
            addresses: { where: { isActive: true }, orderBy: { id: 'asc' } },
          },
        },
        sellerProfile: true,
      },
    });

    if (!user) throw new NotFoundException('User not found.');
    const role = user.roles.find((item) => item !== UserRole.BUYER && item !== UserRole.SELLER)
      ?? user.roles[0]
      ?? UserRole.BUYER;
    const seller = user.sellerProfile;
    const buyer = user.buyerProfile;
    return {
      id: user.id,
      email: user.email,
      role,
      roles: user.roles,
      status: user.status,
      emailVerified: user.emailVerified,
      avatarUrl: user.avatarUrl,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      displayName: seller?.displayName ?? seller?.businessName ?? buyer?.displayName ?? user.email,
      country: seller?.country ?? buyer?.country ?? '',
      phone: seller?.phone ?? buyer?.phone ?? null,
      buyerType: buyer?.buyerType ?? null,
      businessName: seller?.businessName ?? buyer?.businessProfile?.businessName ?? null,
      businessType: seller?.sellerType ?? buyer?.businessProfile?.businessType ?? null,
      sellerProfile: seller,
      businessProfile: buyer?.businessProfile ?? null,
      addresses: buyer?.addresses ?? [],
      preferences: (user.preferences as Record<string, unknown>) ?? {},
    };
  }

  async updateMe(userId: string, changes: UpdateUserProfile): Promise<MeProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { roles: true, buyerProfile: { select: { id: true, businessProfile: { select: { id: true } } } }, sellerProfile: { select: { id: true } } },
    });
    if (!user) throw new NotFoundException('User not found.');

    const slug = changes.slug?.trim().toLowerCase();
    if (slug && user.sellerProfile) {
      const existingSlug = await this.prisma.sellerProfile.findFirst({
        where: { slug, userId: { not: userId } },
        select: { id: true },
      });
      if (existingSlug) throw new ConflictException({ code: 'STORE_ADDRESS_TAKEN', message: 'That store address is already in use.' });
    }

    try {
    await this.prisma.$transaction(async (tx) => {
      if (changes.preferences) {
        const current = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { preferences: true } });
        await tx.user.update({
          where: { id: userId },
          data: { preferences: { ...((current.preferences as Record<string, unknown>) ?? {}), ...changes.preferences } as Prisma.InputJsonObject },
        });
      }

      if (user.roles.includes(UserRole.SELLER)) {
        if (!user.sellerProfile) throw new NotFoundException('Seller profile not found.');
        const sellerType = changes.businessType ? this.sellerTypeFromBusinessType(changes.businessType) : undefined;
        await tx.sellerProfile.update({
          where: { id: user.sellerProfile.id },
          data: {
            ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
            ...(changes.businessName !== undefined ? { businessName: changes.businessName } : {}),
            ...(changes.country !== undefined ? { country: changes.country } : {}),
            ...(changes.phone !== undefined ? { phone: changes.phone } : {}),
            ...(changes.description !== undefined ? { description: changes.description } : {}),
            ...(changes.city !== undefined ? { city: changes.city } : {}),
            ...(changes.region !== undefined ? { region: changes.region } : {}),
            ...(changes.websiteUrl !== undefined ? { websiteUrl: changes.websiteUrl } : {}),
            ...(changes.slug !== undefined ? { slug: slug || null } : {}),
            ...(sellerType ? { sellerType } : {}),
            ...(changes.artisanDetails !== undefined ? { artisanDetails: changes.artisanDetails as Prisma.InputJsonObject } : {}),
          },
        });
      } else if (user.buyerProfile) {
        await tx.buyerProfile.update({
          where: { id: user.buyerProfile.id },
          data: {
            ...(changes.displayName !== undefined ? { displayName: changes.displayName } : {}),
            ...(changes.country !== undefined ? { country: changes.country } : {}),
            ...(changes.phone !== undefined ? { phone: changes.phone } : {}),
          },
        });
        if (user.buyerProfile.businessProfile && changes.businessName !== undefined) {
          await tx.businessProfile.update({ where: { id: user.buyerProfile.businessProfile.id }, data: { businessName: changes.businessName } });
        }
      }
    });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && changes.slug !== undefined) {
        throw new ConflictException({ code: 'STORE_ADDRESS_TAKEN', message: 'That store address is already in use.' });
      }
      throw error;
    }
    return this.getMe(userId);
  }

  async listAddresses(userId: string) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!buyer) throw new BadRequestException('Buyer profile is not available for this account.');
    return this.prisma.userAddress.findMany({ where: { buyerProfileId: buyer.id, isActive: true }, orderBy: [{ isDefault: 'desc' }, { id: 'asc' }] });
  }

  async createAddress(userId: string, input: AddressInput) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!buyer) throw new BadRequestException('Buyer profile is not available for this account.');
    return this.prisma.$transaction(async (tx) => {
      if (input.isDefault) await tx.userAddress.updateMany({ where: { buyerProfileId: buyer.id, isActive: true }, data: { isDefault: false } });
      return tx.userAddress.create({ data: { ...input, buyerProfileId: buyer.id } });
    });
  }

  async updateAddress(userId: string, addressId: string, input: Partial<AddressInput>) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!buyer) throw new BadRequestException('Buyer profile is not available for this account.');
    const existing = await this.prisma.userAddress.findFirst({ where: { id: addressId, buyerProfileId: buyer.id, isActive: true }, select: { id: true } });
    if (!existing) throw new NotFoundException('Address not found.');
    return this.prisma.$transaction(async (tx) => {
      if (input.isDefault) await tx.userAddress.updateMany({ where: { buyerProfileId: buyer.id, isActive: true }, data: { isDefault: false } });
      return tx.userAddress.update({ where: { id: addressId }, data: input });
    });
  }

  async archiveAddress(userId: string, addressId: string) {
    const buyer = await this.prisma.buyerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!buyer) throw new BadRequestException('Buyer profile is not available for this account.');
    const result = await this.prisma.userAddress.updateMany({
      where: { id: addressId, buyerProfileId: buyer.id, isActive: true },
      data: { isActive: false, isDefault: false },
    });
    if (!result.count) throw new NotFoundException('Address not found.');
    return { archived: true };
  }

  private sellerTypeFromBusinessType(value: string): SellerType {
    const types: Record<string, SellerType> = {
      artisan: SellerType.INDIVIDUAL_ARTISAN,
      cooperative: SellerType.ARTISAN_COOPERATIVE,
      manufacturer: SellerType.MANUFACTURER,
      brand: SellerType.BRAND,
      enterprise: SellerType.WHOLESALER,
    };
    const sellerType = types[value];
    if (!sellerType) throw new BadRequestException('Unsupported seller business type.');
    return sellerType;
  }

  async uploadAvatar(
    userId: string,
    file: Express.Multer.File,
  ): Promise<{ avatarUrl: string; avatarPublicId: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarUrl: true, avatarPublicId: true },
    });

    if (!user) throw new NotFoundException('User not found.');

    // Upload to storage first. If storage fails, the DB is not touched.
    let result: UploadResult;
    try {
      result = await this.storage.upload(file, userId);
    } catch (error) {
      this.logger.error(`Avatar upload failed for user ${userId}: ${(error as Error).message}`);
      throw error;
    }

    let updated: { avatarUrl: string | null; avatarPublicId: string | null };
    try {
      updated = await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: result.url, avatarPublicId: result.publicId },
        select: { avatarUrl: true, avatarPublicId: true },
      });
    } catch (error) {
      try { await this.storage.delete(result.publicId); }
      catch (cleanupError) {
        this.logger.warn(`Failed to clean up unreferenced avatar for user ${userId}: ${(cleanupError as Error).message}`);
      }
      throw error;
    }

    // Keep the old image until the new database reference is safely committed.
    if (user.avatarPublicId) {
      try { await this.storage.delete(user.avatarPublicId); }
      catch (error) {
        this.logger.warn(`Failed to delete previous avatar for user ${userId}: ${(error as Error).message}`);
      }
    }

    this.logger.log(`Avatar updated for user ${userId}`);
    return {
      avatarUrl: updated.avatarUrl!,
      avatarPublicId: updated.avatarPublicId!,
    };
  }

  async removeAvatar(userId: string): Promise<{ removed: boolean }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarUrl: true, avatarPublicId: true },
    });

    if (!user) throw new NotFoundException('User not found.');

    if (!user.avatarPublicId) {
      if (!user.avatarUrl) return { removed: false };
      await this.prisma.user.update({ where: { id: userId }, data: { avatarUrl: null, avatarPublicId: null } });
      return { removed: true };
    }

    // Delete from storage first
    try {
      await this.storage.delete(user.avatarPublicId);
    } catch (error) {
      this.logger.warn(
        `Failed to delete avatar from storage for user ${userId}: ${(error as Error).message}`,
      );
      // Continue to clear the DB reference so the user is not stuck with a dangling record.
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        avatarUrl: null,
        avatarPublicId: null,
      },
    });

    this.logger.log(`Avatar removed for user ${userId}`);
    return { removed: true };
  }

  /** Guard: the authenticated user can only modify their own record (userId comes from JWT, never the client). */
  assertOwnership(requestUserId: string, targetUserId: string): void {
    if (requestUserId !== targetUserId) {
      throw new BadRequestException('You can only manage your own profile image.');
    }
  }
}
