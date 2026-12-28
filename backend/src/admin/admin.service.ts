import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { ProductsService } from '../products/products.service';
import {
  AccountStatus,
  OrderStatus,
  ProductStatus,
  SellerType,
  SellerVerificationStatus,
  UserRole,
} from '@prisma/client';
import {
  AdminListQueryDto,
  CreateBrandDto,
  CreateCategoryDto,
  GrantRolePermissionDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateOrderStatusAdminDto,
  UpdatePlatformSettingDto,
  UpdateStaffPermissionsDto,
  UpdateStaffStatusDto,
  VerifySellerDocumentDto,
} from './dto/admin-query.dto';
import { generateToken, sha256Hex } from '../common/utilities/crypto';
import { AppConfig } from '../config/configuration';
import { createTotpSecret, encryptMfaSecret } from '../auth/admin-mfa';
import { defaultPermissionsForRole, normalizePermission, ROLE_DEFAULTS } from '../common/guards/permissions.guard';
import { StorageService } from '../storage/storage.service';
import { EmailService } from '../email/email.service';

const ADMIN_ROLES = [
  UserRole.PLATFORM_ADMIN, UserRole.USER_ADMIN, UserRole.PRODUCT_ADMIN,
  UserRole.OPERATIONS_ADMIN, UserRole.WAREHOUSE_OPERATOR, UserRole.LOGISTICS_MANAGER,
  UserRole.FINANCE_MANAGER, UserRole.SUPPORT_AGENT,
];

const ADMIN_PERMISSION_CODES = new Set([
  'dashboard:read', 'users.read', 'users.manage', 'sellers.verify', 'products.review',
  'orders.read', 'orders.manage', 'payouts.manage', 'refunds.manage', 'finance.read',
  'finance.manage', 'commissions.manage', 'disputes.manage', 'logistics.manage',
  'content.manage', 'staff.manage', 'roles.manage', 'audit.read', 'settings.manage',
  'wholesale:read', 'support:read', 'support:write', 'inventory:read', 'inventory:write',
]);

function validatePermissionCodes(input: string[]) {
  const permissions = [...new Set(input.map((value) => value.trim().toLowerCase()).filter(Boolean))];
  const invalid = permissions.find((permission) => permission === '*' || !ADMIN_PERMISSION_CODES.has(permission));
  if (invalid) throw new BadRequestException(`Unsupported administrative permission: ${invalid}.`);
  return permissions;
}

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'item';
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
    private readonly config: ConfigService<AppConfig>,
    private readonly storage: StorageService,
    private readonly emailService: EmailService,
  ) {}

  async listPlatformSettings() {
    const items = await this.prisma.platformSetting.findMany({ orderBy: { key: 'asc' } });
    return { items: items.map((item) => ({ ...item, value: /(secret|token|password|private.?key|credential)/i.test(item.key) ? '••••••••' : item.value })) };
  }

  async updatePlatformSetting(dto: UpdatePlatformSettingDto, adminId: string) {
    const key = dto.key.trim();
    if (/(secret|token|password|private.?key|credential)/i.test(key)) {
      throw new BadRequestException('Sensitive credentials are managed by deployment configuration and cannot be edited here.');
    }
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.platformSetting.findUnique({ where: { key } });
      const updated = await tx.platformSetting.upsert({
        where: { key },
        create: { key, value: dto.value, type: 'string', updatedBy: adminId },
        update: { value: dto.value, updatedBy: adminId },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'PLATFORM_SETTING_UPDATED', resource: 'PlatformSetting', resourceId: updated.id, metadata: { key, existed: Boolean(existing) } },
      });
      return { ...updated, value: /(secret|token|password|private.?key|credential)/i.test(updated.key) ? '••••••••' : updated.value };
    });
  }

  async getAdminAccess(userId: string, role: UserRole) {
    if (role === UserRole.SUPER_ADMIN || role === UserRole.PLATFORM_ADMIN) {
      return { role, permissions: ['*'] };
    }
    const grants = await this.prisma.rolePermission.findMany({
      where: { role }, select: { permission: { select: { code: true } } },
    });
    const staff = await this.prisma.staffProfile.findUnique({
      where: { userId }, select: { fullName: true, department: true, permissions: true },
    });
    return {
      role,
      permissions: [...new Set([...defaultPermissionsForRole(role), ...grants.map((grant) => grant.permission.code), ...(staff?.permissions ?? [])].map(normalizePermission))],
      staff: staff ? { fullName: staff.fullName, department: staff.department } : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Staff & Roles Management
  // ---------------------------------------------------------------------------

  async listStaff(query: AdminListQueryDto) {
    const { page, limit, q } = query;
    const where = {
      ...(q ? { OR: [
        { fullName: { contains: q, mode: 'insensitive' as const } },
        { department: { contains: q, mode: 'insensitive' as const } },
        { user: { email: { contains: q, mode: 'insensitive' as const } } },
      ] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.staffProfile.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        select: {
          id: true, fullName: true, department: true, employeeId: true, permissions: true,
          isActive: true, mfaEnabled: true, createdAt: true, updatedAt: true,
          user: { select: { id: true, email: true, roles: true, status: true, emailVerified: true } },
        },
      }),
      this.prisma.staffProfile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async listInvitations() {
    const items = await this.prisma.adminInvitation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: {
        id: true, email: true, role: true, fullName: true, department: true,
        invitedBy: true, expiresAt: true, acceptedAt: true, createdAt: true,
      },
    });
    return { items };
  }

  async updateStaffStatus(staffId: string, dto: UpdateStaffStatusDto, adminId: string) {
    const staff = await this.prisma.staffProfile.findUnique({
      where: { id: staffId },
      include: { user: { select: { id: true, roles: true } } },
    });
    if (!staff) throw new NotFoundException('Staff profile not found.');
    if (staff.user.roles.includes(UserRole.SUPER_ADMIN)) {
      throw new ForbiddenException('The Platform Owner staff account cannot be deactivated.');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.staffProfile.update({
        where: { id: staffId },
        data: { isActive: dto.isActive },
        select: { id: true, fullName: true, isActive: true, userId: true },
      });
      if (!dto.isActive) {
        await tx.userSession.updateMany({ where: { userId: staff.userId, revokedAt: null }, data: { revokedAt: new Date() } });
        await tx.refreshToken.updateMany({ where: { userId: staff.userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: dto.isActive ? 'STAFF_REACTIVATED' : 'STAFF_DEACTIVATED',
          resource: 'StaffProfile',
          resourceId: staffId,
          metadata: { reason: dto.reason },
        },
      });
      return updated;
    });
  }

  async updateStaffPermissions(staffId: string, dto: UpdateStaffPermissionsDto, adminId: string) {
    const staff = await this.prisma.staffProfile.findUnique({ where: { id: staffId } });
    if (!staff) throw new NotFoundException('Staff profile not found.');
    const permissions = validatePermissionCodes(dto.permissions);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.staffProfile.update({
        where: { id: staffId },
        data: { permissions },
        select: { id: true, fullName: true, permissions: true },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'STAFF_PERMISSIONS_UPDATED',
          resource: 'StaffProfile',
          resourceId: staffId,
          metadata: { previousPermissions: staff.permissions, newPermissions: permissions },
        },
      });
      return updated;
    });
  }

  async getRolesAndPermissions() {
    const [permissions, rolePermissions] = await this.prisma.$transaction([
      this.prisma.permission.findMany({ orderBy: { code: 'asc' } }),
      this.prisma.rolePermission.findMany({
        include: { permission: true },
        orderBy: [{ role: 'asc' }],
      }),
    ]);
    return {
      roles: Object.values(UserRole).filter((r) => r !== UserRole.BUYER && r !== UserRole.SELLER),
      roleDefaults: ROLE_DEFAULTS,
      permissions,
      grants: rolePermissions,
    };
  }

  async grantRolePermission(dto: GrantRolePermissionDto, adminId: string) {
    const code = dto.code.trim().toLowerCase();
    validatePermissionCodes([code]);
    const [resource, action = 'manage'] = code.split(':');
    return this.prisma.$transaction(async (tx) => {
      const permission = await tx.permission.upsert({
        where: { code },
        create: { code, resource, action, description: dto.description?.trim() ?? `Permission ${code}` },
        update: {},
      });
      const existing = await tx.rolePermission.findUnique({
        where: { role_permissionId: { role: dto.role, permissionId: permission.id } },
      });
      if (existing) throw new ConflictException('This role already has the requested permission.');
      const grant = await tx.rolePermission.create({
        data: { role: dto.role, permissionId: permission.id },
        include: { permission: true },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId, action: 'ROLE_PERMISSION_GRANTED', resource: 'RolePermission',
          resourceId: grant.id, metadata: { role: dto.role, code },
        },
      });
      return grant;
    });
  }

  async revokeRolePermission(grantId: string, adminId: string) {
    const existing = await this.prisma.rolePermission.findUnique({
      where: { id: grantId }, include: { permission: true },
    });
    if (!existing) throw new NotFoundException('Role permission grant not found.');
    return this.prisma.$transaction(async (tx) => {
      await tx.rolePermission.delete({ where: { id: grantId } });
      await tx.auditLog.create({
        data: {
          userId: adminId, action: 'ROLE_PERMISSION_REVOKED', resource: 'RolePermission',
          resourceId: grantId, metadata: { role: existing.role, code: existing.permission.code },
        },
      });
      return { deleted: true, id: grantId };
    });
  }

  async createStaffInvitation(input: { email: string; role: UserRole; fullName: string; department?: string }, invitedBy: string) {
    if (!ADMIN_ROLES.some((role) => role === input.role)) throw new ForbiddenException('The Platform Owner role cannot be assigned through an invitation.');
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email }, select: { id: true } })) {
      throw new ConflictException('A user account already exists for this email address.');
    }
    const token = generateToken(32);
    const invite = await this.prisma.$transaction(async (tx) => {
      const created = await tx.adminInvitation.create({
        data: {
          email, role: input.role, fullName: input.fullName.trim(), department: input.department,
          tokenHash: sha256Hex(token), invitedBy,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: invitedBy, action: 'ADMIN_INVITATION_CREATED', resource: 'AdminInvitation',
          resourceId: created.id, metadata: { email, role: input.role, department: input.department },
        },
      });
      return created;
    });
    let invitationEmailSent = false;
    try {
      await this.emailService.sendStaffInvitation(email, input.fullName.trim(), input.role, token);
      invitationEmailSent = true;
    } catch {
      // The invitation remains available to the authorized admin through the existing invite flow.
    }
    return { id: invite.id, email: invite.email, role: invite.role, expiresAt: invite.expiresAt, invitationToken: token, invitationEmailSent };
  }

  async acceptStaffInvitation(token: string, password: string) {
    const invitation = await this.prisma.adminInvitation.findUnique({ where: { tokenHash: sha256Hex(token) } });
    if (!invitation || invitation.acceptedAt || invitation.expiresAt <= new Date()) {
      throw new UnauthorizedException('The staff invitation is invalid, expired, or already used.');
    }
    if (await this.prisma.user.findUnique({ where: { email: invitation.email }, select: { id: true } })) {
      throw new ConflictException('An account already exists for this invitation. Contact the platform owner.');
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
    const mfaSecret = createTotpSecret();
    const encryptionKey = this.config.get('security.adminMfaEncryptionKey', { infer: true }) as string;
    const encryptedSecret = encryptMfaSecret(mfaSecret, encryptionKey);
    const acceptedAt = new Date();
    const user = await this.prisma.$transaction(async (tx) => {
      const accepted = await tx.adminInvitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, expiresAt: { gt: acceptedAt } },
        data: { acceptedAt },
      });
      if (accepted.count !== 1) throw new UnauthorizedException('The staff invitation was already used or has expired.');
      const created = await tx.user.create({
        data: {
          email: invitation.email, passwordHash, roles: [invitation.role], status: AccountStatus.ACTIVE, emailVerified: true,
          staffProfile: {
            create: {
              fullName: invitation.fullName, department: invitation.department, permissions: [],
              mfaEnabled: true, mfaSecretEncrypted: encryptedSecret,
            },
          },
        },
        select: { id: true, email: true, roles: true },
      });
      await tx.auditLog.create({
        data: {
          userId: invitation.invitedBy, action: 'ADMIN_INVITATION_ACCEPTED', resource: 'User',
          resourceId: created.id, metadata: { role: invitation.role },
        },
      });
      return created;
    });
    const label = encodeURIComponent(`ORIGIN:${user.email}`);
    const issuer = encodeURIComponent('ORIGIN Marketplace');
    return {
      userId: user.id,
      email: user.email,
      role: user.roles[0],
      mfa: { secret: mfaSecret, otpauthUri: `otpauth://totp/${label}?secret=${mfaSecret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30` },
      message: 'Save this MFA secret in an authenticator app. It is shown once and is required at every administrator sign-in.',
    };
  }

  // ---------------------------------------------------------------------------
  // Users & Accounts
  // ---------------------------------------------------------------------------

  async listUsers(query: AdminListQueryDto) {
    const { page, limit, q, status, role } = query;
    const skip = (page - 1) * limit;
    const where = {
      ...(status && Object.values(AccountStatus).includes(status as AccountStatus)
        ? { status: status as AccountStatus }
        : {}),
      ...(role && Object.values(UserRole).includes(role as UserRole)
        ? { roles: { has: role as UserRole } }
        : {}),
      ...(q ? { OR: [
        { email: { contains: q, mode: 'insensitive' as const } },
        { id: { contains: q, mode: 'insensitive' as const } },
        { buyerProfile: { is: { displayName: { contains: q, mode: 'insensitive' as const } } } },
        { sellerProfile: { is: { businessName: { contains: q, mode: 'insensitive' as const } } } },
      ] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where, skip, take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, email: true, roles: true, status: true,
          emailVerified: true, createdAt: true, updatedAt: true,
          buyerProfile: { select: { displayName: true, country: true, buyerType: true } },
          sellerProfile: { select: { id: true, businessName: true, sellerType: true, verificationStatus: true, isActive: true } },
          staffProfile: { select: { id: true, fullName: true, isActive: true, mfaEnabled: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getUserDetail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true, email: true, roles: true, status: true, emailVerified: true,
        avatarUrl: true, createdAt: true, updatedAt: true,
        buyerProfile: {
          include: {
            businessProfile: { select: { id: true, businessName: true, country: true, verificationStatus: true, registrationNumber: true } },
            orders: {
              take: 10, orderBy: { placedAt: 'desc' },
              select: { id: true, status: true, currency: true, totalMinorUnits: true, placedAt: true },
            },
          },
        },
        sellerProfile: {
          select: {
            id: true, businessName: true, sellerType: true, country: true, region: true, city: true,
            verificationStatus: true, isActive: true, commissionRateBps: true, verifiedAt: true, createdAt: true,
            _count: { select: { products: true, sellerOrders: true, payouts: true } },
          },
        },
        staffProfile: {
          select: { id: true, fullName: true, department: true, employeeId: true, permissions: true, isActive: true, mfaEnabled: true, createdAt: true },
        },
        auditLogs: {
          take: 15, orderBy: { createdAt: 'desc' },
          select: { id: true, action: true, resource: true, resourceId: true, createdAt: true, metadata: true },
        },
        supportTickets: {
          take: 10, orderBy: { createdAt: 'desc' },
          select: { id: true, subject: true, status: true, priority: true, createdAt: true },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found.');
    return user;
  }

  // ---------------------------------------------------------------------------
  // Orders Management
  // ---------------------------------------------------------------------------

  async listOrders(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const skip = (page - 1) * limit;
    const where = {
      ...(status && Object.values(OrderStatus).includes(status as OrderStatus) ? { status: status as OrderStatus } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { buyer: { is: { displayName: { contains: q, mode: 'insensitive' as const } } } },
          { buyer: { is: { user: { is: { email: { contains: q, mode: 'insensitive' as const } } } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where, skip, take: limit,
        orderBy: { placedAt: 'desc' },
        include: {
          buyer: { select: { displayName: true, buyerType: true, user: { select: { email: true } } } },
          sellerOrders: {
            select: {
              id: true, status: true, sellerProfileId: true, totalMinorUnits: true,
              sellerProfile: { select: { businessName: true } },
              shipment: { select: { id: true, status: true, trackingNumber: true } },
            },
          },
          payments: { select: { id: true, status: true, provider: true }, take: 1, orderBy: { createdAt: 'desc' } },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getOrderDetail(id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        buyer: { select: { displayName: true, buyerType: true, phone: true, country: true, user: { select: { id: true, email: true } } } },
        address: true,
        sellerOrders: {
          include: {
            sellerProfile: { select: { id: true, businessName: true, sellerType: true, country: true } },
            items: true,
            shipment: { include: { shippingProvider: { select: { name: true, code: true } }, exportDocuments: true } },
          },
        },
        payments: { orderBy: { createdAt: 'desc' }, include: { refunds: true } },
      },
    });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  async updateOrderStatus(id: string, dto: UpdateOrderStatusAdminDto, adminId: string) {
    const order = await this.prisma.order.findUnique({ where: { id } });
    if (!order) throw new NotFoundException('Order not found.');
    const nextStatus = dto.status as OrderStatus;
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.order.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(nextStatus === OrderStatus.CANCELLED ? { cancelledAt: new Date(), cancelReason: dto.reason ?? 'Cancelled by administrator' } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'ORDER_STATUS_UPDATED',
          resource: 'Order',
          resourceId: id,
          metadata: { previousStatus: order.status, newStatus: nextStatus, reason: dto.reason },
        },
      });
      return updated;
    });
  }

  // ---------------------------------------------------------------------------
  // Product & Catalog Review
  // ---------------------------------------------------------------------------

  async listProducts(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const where = {
      ...(status && Object.values(ProductStatus).includes(status as ProductStatus) ? { status: status as ProductStatus } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { name: { contains: q, mode: 'insensitive' as const } },
          { seller: { is: { businessName: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, name: true, slug: true, countryOfOrigin: true, wholesalePriceMinorUnits: true,
          retailPriceMinorUnits: true, priceCurrency: true, moq: true, status: true,
          rejectionReason: true, createdAt: true, updatedAt: true, publishedAt: true,
          seller: { select: { id: true, businessName: true, country: true, verificationStatus: true } },
          category: { select: { id: true, name: true } },
          images: { select: { id: true, url: true, altText: true, isPrimary: true }, take: 3, orderBy: { sortOrder: 'asc' } },
          inventory: { select: { quantityOnHand: true, quantityReserved: true } },
          _count: { select: { certificationRecords: true, variants: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getPendingProducts(query: AdminListQueryDto) {
    return this.listProducts({ ...query, status: ProductStatus.PENDING_APPROVAL });
  }

  async getProductDetail(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include: {
        seller: {
          select: {
            id: true, businessName: true, sellerType: true, country: true, region: true, city: true,
            verificationStatus: true, isActive: true,
          },
        },
        category: true,
        brand: true,
        images: { orderBy: { sortOrder: 'asc' } },
        variants: true,
        attributes: true,
        certificationRecords: { orderBy: { createdAt: 'desc' } },
        inventory: true,
      },
    });
    if (!product) throw new NotFoundException('Product not found.');
    const auditHistory = await this.prisma.auditLog.findMany({
      where: { resource: 'Product', resourceId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { user: { select: { email: true } } },
    });
    return { ...product, auditHistory };
  }

  async moderateProduct(
    id: string,
    action: 'approve' | 'reject' | 'request_changes' | 'suspend' | 'restore',
    reviewerId: string,
    reason?: string,
  ) {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Product not found.');

    let nextStatus: ProductStatus;
    let rejectionReason: string | null = null;
    let publishedAt = existing.publishedAt;

    if (action === 'approve' && existing.status === ProductStatus.PENDING_APPROVAL) {
      return this.approveProduct(id, true, reviewerId, reason);
    }
    if (action === 'reject' && existing.status === ProductStatus.PENDING_APPROVAL) {
      return this.approveProduct(id, false, reviewerId, reason);
    }

    switch (action) {
      case 'approve':
      case 'restore':
        nextStatus = ProductStatus.ACTIVE;
        publishedAt = existing.publishedAt ?? new Date();
        break;
      case 'reject':
        nextStatus = ProductStatus.REJECTED;
        rejectionReason = reason ?? 'Rejected by administrator';
        publishedAt = null;
        break;
      case 'request_changes':
        nextStatus = ProductStatus.DRAFT;
        rejectionReason = reason ?? 'Please update the product listing and resubmit.';
        break;
      case 'suspend':
        nextStatus = ProductStatus.ARCHIVED;
        rejectionReason = reason ?? 'Suspended by administrator';
        break;
      default:
        throw new BadRequestException('Unsupported product moderation action.');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: { status: nextStatus, rejectionReason, publishedAt },
      });
      await tx.auditLog.create({
        data: {
          userId: reviewerId,
          action: `PRODUCT_${action.toUpperCase()}`,
          resource: 'Product',
          resourceId: id,
          metadata: { previousStatus: existing.status, newStatus: nextStatus, reason },
        },
      });
      return updated;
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

  // ---------------------------------------------------------------------------
  // Seller Verification
  // ---------------------------------------------------------------------------

  async listSuppliers(query: AdminListQueryDto) {
    const { page, limit, q, status, category } = query;
    const where = {
      ...(status && Object.values(SellerVerificationStatus).includes(status as SellerVerificationStatus)
        ? { verificationStatus: status as SellerVerificationStatus }
        : {}),
      ...(category && Object.values(SellerType).includes(category as SellerType)
        ? { sellerType: category as SellerType }
        : {}),
      ...(q ? { OR: [
        { businessName: { contains: q, mode: 'insensitive' as const } },
        { country: { contains: q, mode: 'insensitive' as const } },
        { city: { contains: q, mode: 'insensitive' as const } },
        { user: { is: { email: { contains: q, mode: 'insensitive' as const } } } },
      ] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.sellerProfile.findMany({
        where, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, userId: true, sellerType: true, businessName: true, country: true,
          region: true, city: true, description: true, verificationStatus: true, isActive: true,
          verifiedAt: true, commissionRateBps: true, createdAt: true, updatedAt: true,
          user: { select: { email: true, emailVerified: true, status: true } },
          verificationDocuments: { select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true, notes: true } },
          verificationRecords: { select: { id: true, status: true, notes: true, submittedAt: true, reviewedAt: true }, orderBy: { submittedAt: 'desc' }, take: 5 },
          _count: { select: { products: true, sellerOrders: true } },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.sellerProfile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getPendingSuppliers(query: AdminListQueryDto) {
    const { page, limit, q } = query;
    const where = {
      verificationStatus: { in: [SellerVerificationStatus.PENDING, SellerVerificationStatus.UNDER_REVIEW] },
      ...(q ? { OR: [
        { businessName: { contains: q, mode: 'insensitive' as const } },
        { country: { contains: q, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.sellerProfile.findMany({
        where, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, userId: true, sellerType: true, businessName: true, country: true,
          region: true, city: true, description: true, verificationStatus: true, isActive: true,
          createdAt: true,
          verificationDocuments: { select: { id: true, documentType: true, fileName: true, fileUrl: true, uploadedAt: true, verified: true, notes: true } },
          verificationRecords: { select: { id: true, status: true, notes: true, submittedAt: true, reviewedAt: true }, orderBy: { submittedAt: 'desc' }, take: 5 },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.sellerProfile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getSupplierDetail(id: string) {
    const supplier = await this.prisma.sellerProfile.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, emailVerified: true, status: true, createdAt: true } },
        verificationDocuments: { orderBy: { uploadedAt: 'desc' } },
        verificationRecords: { orderBy: { submittedAt: 'desc' } },
        _count: { select: { products: true, sellerOrders: true, payouts: true } },
      },
    });
    if (!supplier) throw new NotFoundException('Seller profile not found.');
    const auditHistory = await this.prisma.auditLog.findMany({
      where: { resource: 'SellerProfile', resourceId: id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { user: { select: { email: true } } },
    });
    return { ...supplier, auditHistory };
  }

  async verifySellerDocument(documentId: string, dto: VerifySellerDocumentDto, reviewerId: string) {
    const doc = await this.prisma.sellerDocument.findUnique({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Seller verification document not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.sellerDocument.update({
        where: { id: documentId },
        data: { verified: dto.verified, ...(dto.notes !== undefined ? { notes: dto.notes } : {}) },
      });
      await tx.auditLog.create({
        data: {
          userId: reviewerId,
          action: dto.verified ? 'SELLER_DOCUMENT_VERIFIED' : 'SELLER_DOCUMENT_REJECTED',
          resource: 'SellerDocument',
          resourceId: documentId,
          metadata: { sellerProfileId: doc.sellerProfileId, documentType: doc.documentType, notes: dto.notes },
        },
      });
      return updated;
    });
  }

  async getSellerVerificationDocumentDownloadUrl(documentId: string) {
    const document = await this.prisma.sellerDocument.findUnique({ where: { id: documentId }, select: { fileKey: true } });
    if (!document) throw new NotFoundException('Seller verification document not found.');
    return { url: await this.storage.createPrivateDownloadUrl(document.fileKey), expiresIn: 300 };
  }

  async getWholesaleBusinessDocumentDownloadUrl(documentId: string) {
    const document = await this.prisma.businessDocument.findUnique({ where: { id: documentId }, select: { fileKey: true } });
    if (!document) throw new NotFoundException('Wholesale business verification document not found.');
    return { url: await this.storage.createPrivateDownloadUrl(document.fileKey), expiresIn: 300 };
  }

  async getPendingWholesaleBusinesses(query: AdminListQueryDto) {
    const { page, limit, q } = query;
    const where = {
      verificationStatus: { in: ['PENDING', 'UNDER_REVIEW'] },
      ...(q ? { OR: [
        { businessName: { contains: q, mode: 'insensitive' as const } },
        { country: { contains: q, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.businessProfile.findMany({
        where, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, businessName: true, businessType: true, registrationNumber: true,
          taxId: true, country: true, city: true, website: true, description: true,
          verificationStatus: true, createdAt: true,
          buyerProfile: { select: { user: { select: { id: true, email: true, emailVerified: true } } } },
          documents: { select: { id: true, documentType: true, fileName: true, uploadedAt: true, verified: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.businessProfile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async verifyWholesaleBusiness(id: string, action: 'approve' | 'reject' | 'request_info', reviewerId: string, reason?: string) {
    const current = await this.prisma.businessProfile.findUnique({ where: { id }, select: { id: true } });
    if (!current) throw new NotFoundException('Wholesale business profile not found.');
    const verificationStatus = action === 'approve' ? 'APPROVED' : action === 'reject' ? 'REJECTED' : 'UNDER_REVIEW';
    return this.prisma.$transaction(async (tx) => {
      const profile = await tx.businessProfile.update({ where: { id }, data: { verificationStatus } });
      await tx.auditLog.create({
        data: { userId: reviewerId, action: `WHOLESALE_BUSINESS_${action.toUpperCase()}`, resource: 'BusinessProfile', resourceId: id, metadata: { reason } },
      });
      return profile;
    });
  }

  async verifySupplier(id: string, action: 'approve' | 'reject' | 'request_info' | 'suspend', reviewerId: string, reason?: string) {
    const current = await this.prisma.sellerProfile.findUnique({
      where: { id },
      select: { id: true, verificationStatus: true, businessName: true, country: true },
    });
    if (!current) throw new NotFoundException('Seller profile not found.');
    const verificationStatus = action === 'approve'
      ? SellerVerificationStatus.APPROVED
      : action === 'reject'
        ? SellerVerificationStatus.REJECTED
        : action === 'suspend'
          ? SellerVerificationStatus.SUSPENDED
          : SellerVerificationStatus.UNDER_REVIEW;

    const supplier = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.sellerProfile.update({
        where: { id },
        data: {
          verificationStatus,
          isActive: action === 'approve',
          verifiedAt: action === 'approve' ? new Date() : null,
        },
      });
      await tx.sellerVerification.create({
        data: { sellerProfileId: id, status: verificationStatus, notes: reason, reviewedBy: reviewerId, reviewedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          userId: reviewerId,
          action: `SELLER_${action.toUpperCase()}`,
          resource: 'SellerProfile',
          resourceId: id,
          metadata: { previousStatus: current.verificationStatus, newStatus: verificationStatus, reason },
        },
      });
      return updated;
    });
    return supplier;
  }

  async updateUserStatus(userId: string, status: string, adminId: string, reason?: string) {
    if (!Object.values(AccountStatus).includes(status as AccountStatus)) {
      throw new ForbiddenException('Unsupported account status.');
    }
    const existing = await this.prisma.user.findUnique({ where: { id: userId }, select: { roles: true, status: true } });
    if (!existing) throw new NotFoundException('User not found.');
    if (existing.roles.includes(UserRole.SUPER_ADMIN)) {
      throw new ForbiddenException('The Platform Owner account is protected from status changes.');
    }
    const user = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id: userId }, data: { status: status as AccountStatus } });
      if (status !== AccountStatus.ACTIVE) {
        await tx.userSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
        await tx.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'USER_STATUS_CHANGED',
          resource: 'User',
          resourceId: userId,
          metadata: { previousStatus: existing.status, newStatus: status, reason },
        },
      });
      return updated;
    });
    return { id: user.id, status: user.status };
  }

  // ---------------------------------------------------------------------------
  // Categories & Brands
  // ---------------------------------------------------------------------------

  async listCategories() {
    const items = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    });
    return { items };
  }

  async createCategory(dto: CreateCategoryDto, adminId: string) {
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    return this.prisma.$transaction(async (tx) => {
      const category = await tx.category.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() ?? null,
          parentId: dto.parentId ?? null,
          imageUrl: dto.imageUrl?.trim() ?? null,
          sortOrder: dto.sortOrder ?? 0,
          isActive: dto.isActive ?? true,
        },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'CATEGORY_CREATED', resource: 'Category', resourceId: category.id, metadata: { name: category.name, slug } },
      });
      return category;
    });
  }

  async updateCategory(id: string, dto: UpdateCategoryDto, adminId: string) {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Category not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.parentId !== undefined ? { parentId: dto.parentId } : {}),
          ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
          ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'CATEGORY_UPDATED', resource: 'Category', resourceId: id, metadata: { name: updated.name, isActive: updated.isActive } },
      });
      return updated;
    });
  }

  async listBrands() {
    const items = await this.prisma.brand.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    });
    return { items };
  }

  async createBrand(dto: CreateBrandDto, adminId: string) {
    const slug = dto.slug ? slugify(dto.slug) : slugify(dto.name);
    return this.prisma.$transaction(async (tx) => {
      const brand = await tx.brand.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() ?? null,
          logoUrl: dto.logoUrl?.trim() ?? null,
          country: dto.country?.trim() ?? null,
          isActive: dto.isActive ?? true,
        },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'BRAND_CREATED', resource: 'Brand', resourceId: brand.id, metadata: { name: brand.name, slug } },
      });
      return brand;
    });
  }

  async updateBrand(id: string, dto: UpdateBrandDto, adminId: string) {
    const existing = await this.prisma.brand.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Brand not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.brand.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description } : {}),
          ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl } : {}),
          ...(dto.country !== undefined ? { country: dto.country } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'BRAND_UPDATED', resource: 'Brand', resourceId: id, metadata: { name: updated.name, isActive: updated.isActive } },
      });
      return updated;
    });
  }

  // ---------------------------------------------------------------------------
  // Audit Logs
  // ---------------------------------------------------------------------------

  async listAuditLogs(query: AdminListQueryDto) {
    const { page, limit, q, action, resource, from, to } = query;
    const where = {
      ...(action ? { action: { contains: action, mode: 'insensitive' as const } } : {}),
      ...(resource ? { resource: { equals: resource, mode: 'insensitive' as const } } : {}),
      ...(from || to ? {
        createdAt: {
          ...(from ? { gte: new Date(from) } : {}),
          ...(to ? { lte: new Date(/^\d{4}-\d{2}-\d{2}$/.test(to) ? `${to}T23:59:59.999Z` : to) } : {}),
        },
      } : {}),
      ...(q ? {
        OR: [
          { action: { contains: q, mode: 'insensitive' as const } },
          { resource: { contains: q, mode: 'insensitive' as const } },
          { resourceId: { contains: q, mode: 'insensitive' as const } },
          { user: { is: { email: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, email: true, roles: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}
