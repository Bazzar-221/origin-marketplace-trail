import { Injectable, ConflictException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { Prisma } from '@prisma/client';

@Injectable()
export class InventoryService {
  private readonly logger = new Logger(InventoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Atomically reserve stock for a cart item.
   * Uses a SELECT … FOR UPDATE via raw SQL through Prisma's $queryRaw to prevent
   * two concurrent requests from both seeing sufficient stock and over-selling.
   *
   * Returns the reservation ID, or throws ConflictException if stock is insufficient.
   */
  async reserveStock(
    productId: string,
    quantity: number,
    cartItemId: string,
    ttlMinutes = 30,
  ): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      // Lock the inventory row
      const rows = await tx.$queryRaw<{ id: string; quantityOnHand: number; quantityReserved: number }[]>`
        SELECT id, "quantityOnHand", "quantityReserved"
        FROM "Inventory"
        WHERE "productId" = ${productId}
        FOR UPDATE
      `;
      const inventory = rows[0];
      if (!inventory) throw new NotFoundException(`Inventory not found for product ${productId}.`);

      const available = inventory.quantityOnHand - inventory.quantityReserved;
      if (available < quantity) {
        throw new ConflictException(
          `Insufficient stock: ${available} units available, ${quantity} requested.`,
        );
      }

      await tx.inventory.update({
        where: { id: inventory.id },
        data: { quantityReserved: { increment: quantity } },
      });

      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000);
      const reservation = await tx.inventoryReservation.create({
        data: {
          inventoryId: inventory.id,
          cartItemId,
          quantity,
          expiresAt,
        },
      });

      return reservation.id;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  /** Release a reservation, returning reserved units to available. */
  async releaseReservation(reservationId: string): Promise<void> {
    const reservation = await this.prisma.inventoryReservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation || reservation.releasedAt) return;

    await this.prisma.$transaction([
      this.prisma.inventoryReservation.update({
        where: { id: reservationId },
        data: { releasedAt: new Date() },
      }),
      this.prisma.inventory.update({
        where: { id: reservation.inventoryId },
        data: { quantityReserved: { decrement: reservation.quantity } },
      }),
    ]);
  }

  /** Convert reservation to deducted stock after payment confirmation. */
  async confirmReservation(reservationId: string, orderId: string): Promise<void> {
    const reservation = await this.prisma.inventoryReservation.findUnique({
      where: { id: reservationId },
    });
    if (!reservation || reservation.releasedAt) return;

    await this.prisma.$transaction([
      this.prisma.inventoryReservation.update({
        where: { id: reservationId },
        data: { releasedAt: new Date(), orderId },
      }),
      this.prisma.inventory.update({
        where: { id: reservation.inventoryId },
        data: {
          quantityOnHand: { decrement: reservation.quantity },
          quantityReserved: { decrement: reservation.quantity },
        },
      }),
      this.prisma.inventoryAdjustment.create({
        data: {
          inventoryId: reservation.inventoryId,
          delta: -reservation.quantity,
          reason: 'ORDER_FULFILLED',
          reference: orderId,
        },
      }),
    ]);
  }

  /** Release all expired reservations. Run periodically via cron job. */
  async releaseExpiredReservations(): Promise<number> {
    const expired = await this.prisma.inventoryReservation.findMany({
      where: { expiresAt: { lt: new Date() }, releasedAt: null },
    });

    for (const r of expired) {
      await this.releaseReservation(r.id).catch((err) =>
        this.logger.error(`Failed to release reservation ${r.id}: ${err.message}`),
      );
    }

    return expired.length;
  }

  async adjustStock(productId: string, delta: number, reason: string, reference?: string, adjustedBy?: string) {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ id: string; quantityOnHand: number }[]>`
        SELECT id, "quantityOnHand" FROM "Inventory" WHERE "productId" = ${productId} FOR UPDATE
      `;
      const inv = rows[0];
      if (!inv) throw new NotFoundException('Inventory not found.');
      if (inv.quantityOnHand + delta < 0) {
        throw new ConflictException('Adjustment would result in negative stock.');
      }
      await tx.inventory.update({
        where: { id: inv.id },
        data: { quantityOnHand: { increment: delta } },
      });
      await tx.inventoryAdjustment.create({
        data: { inventoryId: inv.id, delta, reason, reference, adjustedBy },
      });
    });
  }
}
