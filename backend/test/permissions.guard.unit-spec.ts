import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';

function contextFor(role: UserRole): ExecutionContext {
  return {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({ getRequest: () => ({ user: { sub: 'user-1', role } }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const reflector = { getAllAndOverride: jest.fn().mockReturnValue(['users.read']) } as unknown as Reflector;

  it('lets the platform owner role access protected admin operations', async () => {
    const prisma = { rolePermission: { findMany: jest.fn() } };
    const guard = new PermissionsGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextFor(UserRole.SUPER_ADMIN))).resolves.toBe(true);
    expect(prisma.rolePermission.findMany).not.toHaveBeenCalled();
  });

  it('uses stored role grants for staff permissions', async () => {
    const prisma = {
      rolePermission: { findMany: jest.fn().mockResolvedValue([{ permission: { code: 'users:read' } }]) },
      staffProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new PermissionsGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextFor(UserRole.USER_ADMIN))).resolves.toBe(true);
  });

  it('denies staff without the required permission', async () => {
    const prisma = {
      rolePermission: { findMany: jest.fn().mockResolvedValue([]) },
      staffProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new PermissionsGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextFor(UserRole.WAREHOUSE_OPERATOR))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not treat a platform administrator as an unrestricted owner', async () => {
    const prisma = {
      rolePermission: { findMany: jest.fn().mockResolvedValue([]) },
      staffProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new PermissionsGuard(reflector, prisma as never);
    await expect(guard.canActivate(contextFor(UserRole.PLATFORM_ADMIN))).resolves.toBe(true);
    expect(prisma.rolePermission.findMany).toHaveBeenCalled();
  });

  it('keeps role administration outside the platform administrator defaults', async () => {
    const roleReflector = { getAllAndOverride: jest.fn().mockReturnValue(['roles.manage']) } as unknown as Reflector;
    const prisma = {
      rolePermission: { findMany: jest.fn().mockResolvedValue([]) },
      staffProfile: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const guard = new PermissionsGuard(roleReflector, prisma as never);
    await expect(guard.canActivate(contextFor(UserRole.PLATFORM_ADMIN))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
