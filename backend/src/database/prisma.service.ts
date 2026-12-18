import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  constructor() {
    super({
      log: [
        { emit: 'event', level: 'query' },
        { emit: 'stdout', level: 'error' },
        { emit: 'stdout', level: 'warn' },
      ],
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Database connected');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Database disconnected');
  }

  /** Soft-assert no transactions are open: useful in tests. */
  async cleanDatabase(): Promise<void> {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('cleanDatabase must only be called in test environment');
    }
    // Delete in dependency order
    const tables = [
      'ShipmentTrackingEvent', 'Shipment',
      'SellerLedgerEntry', 'SellerLedgerAccount',
      'PlatformLedgerEntry', 'BuyerLedgerAccount',
      'Payout', 'Refund',
      'PaymentEvent', 'Payment',
      'IdempotencyRecord',
      'OrderItem', 'SellerOrder', 'Order',
      'InventoryReservation', 'InventoryAdjustment', 'Inventory',
      'CartItem', 'Cart',
      'ProductAttribute', 'ProductImage', 'ProductVariant', 'Product',
      'Category',
      'SupplierVerification', 'SupplierProfile',
      'UserAddress', 'BuyerProfile',
      'AuditLog', 'Notification', 'SupportTicket',
      'Review',
      'PasswordReset', 'EmailVerification',
      'RefreshToken', 'UserSession',
      'User',
    ];
    for (const table of tables) {
      await this.$executeRawUnsafe(`DELETE FROM "${table}"`);
    }
  }
}
