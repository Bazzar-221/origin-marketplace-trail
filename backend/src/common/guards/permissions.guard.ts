import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';
import { JwtPayload } from '../../auth/interfaces/jwt-payload.interface';

export const ROLE_DEFAULTS: Partial<Record<UserRole, string[]>> = {
  [UserRole.SUPER_ADMIN]: ['*'],
  [UserRole.PLATFORM_ADMIN]: ['dashboard:read', 'users.read', 'users.manage', 'sellers.verify', 'products.review', 'orders.manage', 'finance.read', 'payouts.manage', 'refunds.manage', 'disputes.manage', 'logistics.manage', 'content.manage', 'staff.manage', 'commissions.manage', 'audit.read'],
  [UserRole.USER_ADMIN]: ['dashboard:read', 'users.read', 'users.manage', 'sellers.verify'],
  [UserRole.PRODUCT_ADMIN]: ['dashboard:read', 'products.review', 'sellers.verify', 'content.manage'],
  [UserRole.OPERATIONS_ADMIN]: ['dashboard:read', 'orders.manage', 'logistics.manage', 'wholesale:read', 'support:read'],
  [UserRole.WAREHOUSE_OPERATOR]: ['inventory:read', 'inventory:write', 'orders.read'],
  [UserRole.LOGISTICS_MANAGER]: ['dashboard:read', 'logistics.manage', 'orders.read', 'settings.manage'],
  [UserRole.FINANCE_MANAGER]: ['dashboard:read', 'finance.read', 'payouts.manage', 'refunds.manage', 'commissions.manage', 'orders.read'],
  [UserRole.SUPPORT_AGENT]: ['dashboard:read', 'users.read', 'orders.read', 'support:read', 'support:write', 'disputes.manage'],
};

const LEGACY_PERMISSION_ALIASES: Record<string, string> = {
  'users:read': 'users.read', 'users:write': 'users.manage',
  'sellers:review': 'sellers.verify', 'products:review': 'products.review',
  'orders:read': 'orders.read', 'orders:write': 'orders.manage',
  'finance:read': 'finance.read', 'shipments:read': 'logistics.manage',
  'shipments:write': 'logistics.manage', 'categories:manage': 'content.manage',
  'disputes:manage': 'disputes.manage',
};

export function normalizePermission(code: string): string {
  return LEGACY_PERMISSION_ALIASES[code] ?? code;
}

export function defaultPermissionsForRole(role: UserRole): string[] {
  return ROLE_DEFAULTS[role] ?? [];
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(), context.getClass(),
    ]);
    if (!required?.length) return true;

    const request = context.switchToHttp().getRequest<{ user?: JwtPayload }>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Authentication required.');

    if (user.role === UserRole.SUPER_ADMIN) return true;

    const roles = Object.values(UserRole).filter((role) => role === user.role);
    const [grants, staff] = await Promise.all([
      this.prisma.rolePermission.findMany({
        where: { role: { in: roles } },
        select: { permission: { select: { code: true } } },
      }),
      this.prisma.staffProfile.findUnique({ where: { userId: user.sub }, select: { permissions: true, isActive: true } }),
    ]);
    if (staff && !staff.isActive) throw new ForbiddenException('This staff account has been deactivated.');
    const granted = new Set([
      ...defaultPermissionsForRole(user.role),
      ...grants.map((grant) => grant.permission.code),
      ...(staff?.permissions ?? []),
    ].map(normalizePermission));
    if (granted.has('*') || required.every((permission) => granted.has(permission))) return true;
    throw new ForbiddenException('You do not have permission to perform this action.');
  }
}
