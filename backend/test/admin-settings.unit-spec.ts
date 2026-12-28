import { BadRequestException } from '@nestjs/common';
import { AdminService } from '../src/admin/admin.service';

describe('Admin platform settings', () => {
  it('redacts sensitive values when listing stored settings', async () => {
    const prisma = {
      platformSetting: {
        findMany: jest.fn().mockResolvedValue([
          { id: '1', key: 'support.email', value: 'help@example.test' },
          { id: '2', key: 'payment.secretKey', value: 'do-not-return' },
        ]),
      },
    };
    const service = new AdminService(prisma as never, {} as never, {} as never, {} as never, {} as never);
    await expect(service.listPlatformSettings()).resolves.toEqual({
      items: [
        { id: '1', key: 'support.email', value: 'help@example.test' },
        { id: '2', key: 'payment.secretKey', value: '••••••••' },
      ],
    });
  });

  it('rejects writes for deployment-managed secrets', async () => {
    const prisma = { $transaction: jest.fn() };
    const service = new AdminService(prisma as never, {} as never, {} as never, {} as never, {} as never);
    await expect(service.updatePlatformSetting({ key: 'oauth.token', value: 'new-value' }, 'admin-1'))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
