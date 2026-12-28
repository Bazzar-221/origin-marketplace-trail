import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { LedgerEntryType, PaymentProvider, PaymentStatus, PayoutStatus, RefundStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AdminListQueryDto, CreateCommissionRuleDto, PayoutDecisionDto, RefundDecisionDto } from './dto/admin-query.dto';

function maskReference(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.length <= 4) return '****';
  return `${'*'.repeat(Math.max(4, value.length - 4))}${value.slice(-4)}`;
}

@Injectable()
export class AdminFinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async listPayments(query: AdminListQueryDto) {
    const { page, limit, q, status, provider, currency } = query;
    const where = {
      ...(status && Object.values(PaymentStatus).includes(status as PaymentStatus) ? { status: status as PaymentStatus } : {}),
      ...(provider && Object.values(PaymentProvider).includes(provider as PaymentProvider) ? { provider: provider as PaymentProvider } : {}),
      ...(currency ? { currency: currency.toUpperCase() } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { orderId: { contains: q, mode: 'insensitive' as const } },
          { internalReference: { contains: q, mode: 'insensitive' as const } },
          { providerReference: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, orderId: true, provider: true, status: true,
          amountMinorUnits: true, currency: true, internalReference: true,
          providerReference: true, createdAt: true, verifiedAt: true, failedAt: true,
          order: { select: { buyer: { select: { displayName: true, user: { select: { email: true } } } } } },
          _count: { select: { events: true, refunds: true } },
        },
      }),
      this.prisma.payment.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getPaymentDetail(id: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { id },
      select: {
        id: true, orderId: true, provider: true, providerReference: true,
        internalReference: true, status: true, currency: true, amountMinorUnits: true,
        createdAt: true, verifiedAt: true, failedAt: true,
        order: {
          select: {
            id: true, status: true, currency: true, totalMinorUnits: true, placedAt: true,
            buyer: { select: { displayName: true, buyerType: true, user: { select: { email: true } } } },
          },
        },
        events: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, eventType: true, processed: true, processedAt: true, error: true, createdAt: true },
        },
        refunds: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, status: true, currency: true, amountMinorUnits: true, reason: true, processedAt: true, createdAt: true },
        },
      },
    });
    if (!payment) throw new NotFoundException('Payment not found.');
    return payment;
  }

  async listPayouts(query: AdminListQueryDto) {
    const { page, limit, q, status, currency } = query;
    const where = {
      ...(status && Object.values(PayoutStatus).includes(status as PayoutStatus) ? { status: status as PayoutStatus } : {}),
      ...(currency ? { currency: currency.toUpperCase() } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { providerReference: { contains: q, mode: 'insensitive' as const } },
          { sellerProfile: { is: { businessName: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.payout.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, sellerProfileId: true, approvedBy: true, status: true,
          amountMinorUnits: true, currency: true, paymentMethod: true,
          accountReference: true, providerReference: true, notes: true,
          createdAt: true, updatedAt: true, processedAt: true, isEnabled: true,
          sellerProfile: { select: { businessName: true, sellerType: true, country: true, verificationStatus: true } },
        },
      }),
      this.prisma.payout.count({ where }),
    ]);
    return {
      items: items.map((item) => ({ ...item, accountReference: maskReference(item.accountReference) })),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async decidePayout(id: string, dto: PayoutDecisionDto, adminId: string) {
    const current = await this.prisma.payout.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Payout not found.');

    const allowed: Record<PayoutDecisionDto['action'], PayoutStatus[]> = {
      approve: [PayoutStatus.PENDING],
      process: [PayoutStatus.APPROVED],
      succeed: [PayoutStatus.PROCESSING, PayoutStatus.APPROVED],
      fail: [PayoutStatus.PROCESSING, PayoutStatus.APPROVED, PayoutStatus.PENDING],
      cancel: [PayoutStatus.PENDING, PayoutStatus.APPROVED],
    };
    const targetStatus: Record<PayoutDecisionDto['action'], PayoutStatus> = {
      approve: PayoutStatus.APPROVED,
      process: PayoutStatus.PROCESSING,
      succeed: PayoutStatus.SUCCEEDED,
      fail: PayoutStatus.FAILED,
      cancel: PayoutStatus.CANCELLED,
    };

    if (!allowed[dto.action].includes(current.status)) {
      throw new BadRequestException(`Cannot ${dto.action} a payout in status ${current.status}.`);
    }

    const nextStatus = targetStatus[dto.action];
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(dto.action === 'approve' ? { approvedBy: adminId } : {}),
          ...(dto.providerReference ? { providerReference: dto.providerReference } : {}),
          ...(dto.notes ? { notes: dto.notes } : {}),
          ...(['succeed', 'fail', 'cancel'].includes(dto.action) ? { processedAt: new Date() } : {}),
        },
      });

      if (dto.action === 'succeed') {
        const account = await tx.sellerLedgerAccount.upsert({
          where: { sellerProfileId: current.sellerProfileId },
          create: { sellerProfileId: current.sellerProfileId, currency: current.currency },
          update: {},
        });
        await tx.sellerLedgerEntry.create({
          data: {
            accountId: account.id,
            entryType: LedgerEntryType.PAYOUT_DEBIT,
            amountMinorUnits: current.amountMinorUnits,
            currency: current.currency,
            reference: dto.providerReference ?? current.id,
            description: `Payout settled (${current.paymentMethod})`,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: `PAYOUT_${dto.action.toUpperCase()}`,
          resource: 'Payout',
          resourceId: id,
          metadata: { previousStatus: current.status, newStatus: nextStatus, notes: dto.notes, providerReference: dto.providerReference },
        },
      });
      return { ...updated, accountReference: maskReference(updated.accountReference) };
    });
  }

  async listRefunds(query: AdminListQueryDto) {
    const { page, limit, q, status, currency } = query;
    const where = {
      ...(status && Object.values(RefundStatus).includes(status as RefundStatus) ? { status: status as RefundStatus } : {}),
      ...(currency ? { currency: currency.toUpperCase() } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { paymentId: { contains: q, mode: 'insensitive' as const } },
          { orderId: { contains: q, mode: 'insensitive' as const } },
          { reason: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.refund.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          payment: {
            select: {
              provider: true, internalReference: true, amountMinorUnits: true, currency: true, status: true,
            },
          },
        },
      }),
      this.prisma.refund.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async decideRefund(id: string, dto: RefundDecisionDto, adminId: string) {
    const current = await this.prisma.refund.findUnique({
      where: { id },
      include: { payment: true },
    });
    if (!current) throw new NotFoundException('Refund not found.');

    const allowed: Record<RefundDecisionDto['action'], RefundStatus[]> = {
      approve: [RefundStatus.PENDING],
      reject: [RefundStatus.PENDING],
      process: [RefundStatus.APPROVED],
      succeed: [RefundStatus.PROCESSING, RefundStatus.APPROVED],
      fail: [RefundStatus.PROCESSING, RefundStatus.APPROVED],
    };
    const targetStatus: Record<RefundDecisionDto['action'], RefundStatus> = {
      approve: RefundStatus.APPROVED,
      reject: RefundStatus.REJECTED,
      process: RefundStatus.PROCESSING,
      succeed: RefundStatus.SUCCEEDED,
      fail: RefundStatus.FAILED,
    };

    if (!allowed[dto.action].includes(current.status)) {
      throw new BadRequestException(`Cannot ${dto.action} a refund in status ${current.status}.`);
    }

    const nextStatus = targetStatus[dto.action];
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.refund.update({
        where: { id },
        data: {
          status: nextStatus,
          ...(dto.action === 'approve' || dto.action === 'reject' ? { approvedBy: adminId } : {}),
          ...(dto.providerReference ? { providerReference: dto.providerReference } : {}),
          ...(dto.reason ? { reason: dto.reason } : {}),
          ...(['succeed', 'fail', 'reject'].includes(dto.action) ? { processedAt: new Date() } : {}),
        },
      });

      if (dto.action === 'succeed') {
        const paymentStatus = current.amountMinorUnits >= current.payment.amountMinorUnits
          ? PaymentStatus.REFUNDED
          : PaymentStatus.PARTIALLY_REFUNDED;
        await tx.payment.update({ where: { id: current.paymentId }, data: { status: paymentStatus } });
      }

      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: `REFUND_${dto.action.toUpperCase()}`,
          resource: 'Refund',
          resourceId: id,
          metadata: { previousStatus: current.status, newStatus: nextStatus, reason: dto.reason, providerReference: dto.providerReference },
        },
      });
      return updated;
    });
  }

  async listLedger(query: AdminListQueryDto) {
    const { page, limit, q, currency, category } = query;
    const scope = category === 'platform' ? 'platform' : 'seller';

    if (scope === 'platform') {
      const where = {
        ...(currency ? { currency: currency.toUpperCase() } : {}),
        ...(q ? {
          OR: [
            { reference: { contains: q, mode: 'insensitive' as const } },
            { description: { contains: q, mode: 'insensitive' as const } },
          ],
        } : {}),
      };
      const [items, total] = await this.prisma.$transaction([
        this.prisma.platformLedgerEntry.findMany({
          where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
          include: { account: { select: { buyer: { select: { displayName: true } } } } },
        }),
        this.prisma.platformLedgerEntry.count({ where }),
      ]);
      return { scope, items, total, page, limit, totalPages: Math.ceil(total / limit) };
    }

    const where = {
      ...(currency ? { currency: currency.toUpperCase() } : {}),
      ...(q ? {
        OR: [
          { reference: { contains: q, mode: 'insensitive' as const } },
          { description: { contains: q, mode: 'insensitive' as const } },
          { account: { is: { sellerProfile: { is: { businessName: { contains: q, mode: 'insensitive' as const } } } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.sellerLedgerEntry.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: { account: { select: { sellerProfile: { select: { id: true, businessName: true } } } } },
      }),
      this.prisma.sellerLedgerEntry.count({ where }),
    ]);
    return { scope, items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async listCommissionRules() {
    const items = await this.prisma.commissionRule.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
    return { items };
  }

  async createCommissionRule(dto: CreateCommissionRuleDto, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const rule = await tx.commissionRule.create({
        data: {
          name: dto.name.trim(),
          sellerType: dto.sellerType ?? null,
          sellerProfileId: dto.sellerProfileId ?? null,
          categoryId: dto.categoryId ?? null,
          rateBps: dto.rateBps,
          validFrom: dto.validFrom ? new Date(dto.validFrom) : new Date(),
          validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
          createdBy: adminId,
          isActive: true,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'COMMISSION_RULE_CREATED',
          resource: 'CommissionRule',
          resourceId: rule.id,
          metadata: { name: rule.name, rateBps: rule.rateBps, sellerType: rule.sellerType, categoryId: rule.categoryId },
        },
      });
      return rule;
    });
  }

  async toggleCommissionRule(id: string, isActive: boolean, adminId: string) {
    const existing = await this.prisma.commissionRule.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Commission rule not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.commissionRule.update({ where: { id }, data: { isActive } });
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'COMMISSION_RULE_UPDATED',
          resource: 'CommissionRule',
          resourceId: id,
          metadata: { previousActive: existing.isActive, newActive: isActive },
        },
      });
      return updated;
    });
  }

  async reconciliation() {
    const [
      succeededPayments,
      sellerOrders,
      succeededRefunds,
      settledPayouts,
      ledgerEntries,
      unprocessedEvents,
      disputedPayments,
    ] = await this.prisma.$transaction([
      this.prisma.payment.groupBy({ by: ['currency'], where: { status: PaymentStatus.SUCCEEDED }, _sum: { amountMinorUnits: true }, _count: { _all: true } }),
      this.prisma.sellerOrder.groupBy({ by: ['currency'], _sum: { totalMinorUnits: true, commissionMinorUnits: true, sellerEarningsMinorUnits: true } }),
      this.prisma.refund.groupBy({ by: ['currency'], where: { status: RefundStatus.SUCCEEDED }, _sum: { amountMinorUnits: true }, _count: { _all: true } }),
      this.prisma.payout.groupBy({ by: ['currency'], where: { status: PayoutStatus.SUCCEEDED }, _sum: { amountMinorUnits: true }, _count: { _all: true } }),
      this.prisma.sellerLedgerEntry.groupBy({ by: ['currency', 'entryType'], _sum: { amountMinorUnits: true } }),
      this.prisma.paymentEvent.findMany({
        where: { processed: false },
        take: 25,
        orderBy: { createdAt: 'desc' },
        include: { payment: { select: { internalReference: true, provider: true } } },
      }),
      this.prisma.payment.findMany({
        where: { status: PaymentStatus.DISPUTED },
        take: 25,
        orderBy: { updatedAt: 'desc' },
      }),
    ]);

    const currencies = new Set<string>([
      ...succeededPayments.map((r) => r.currency),
      ...sellerOrders.map((r) => r.currency),
      ...succeededRefunds.map((r) => r.currency),
      ...settledPayouts.map((r) => r.currency),
      ...ledgerEntries.map((r) => r.currency),
    ]);

    const byCurrency = Array.from(currencies).map((currency) => {
      const paid = succeededPayments.find((r) => r.currency === currency)?._sum.amountMinorUnits ?? 0n;
      const orderTotal = sellerOrders.find((r) => r.currency === currency)?._sum.totalMinorUnits ?? 0n;
      const commissions = sellerOrders.find((r) => r.currency === currency)?._sum.commissionMinorUnits ?? 0n;
      const sellerEarnings = sellerOrders.find((r) => r.currency === currency)?._sum.sellerEarningsMinorUnits ?? 0n;
      const refunds = succeededRefunds.find((r) => r.currency === currency)?._sum.amountMinorUnits ?? 0n;
      const payouts = settledPayouts.find((r) => r.currency === currency)?._sum.amountMinorUnits ?? 0n;
      const ledgerEarnings = ledgerEntries.find((r) => r.currency === currency && r.entryType === LedgerEntryType.SUPPLIER_EARNINGS)?._sum.amountMinorUnits ?? 0n;
      const ledgerPayouts = ledgerEntries.find((r) => r.currency === currency && r.entryType === LedgerEntryType.PAYOUT_DEBIT)?._sum.amountMinorUnits ?? 0n;

      return {
        currency,
        paymentsSucceededMinorUnits: paid.toString(),
        sellerOrdersTotalMinorUnits: orderTotal.toString(),
        commissionsMinorUnits: commissions.toString(),
        sellerEarningsMinorUnits: sellerEarnings.toString(),
        refundsSucceededMinorUnits: refunds.toString(),
        payoutsSettledMinorUnits: payouts.toString(),
        ledgerEarningsMinorUnits: ledgerEarnings.toString(),
        ledgerPayoutsMinorUnits: ledgerPayouts.toString(),
        paymentVsOrderVarianceMinorUnits: (paid - orderTotal).toString(),
        payoutVsLedgerVarianceMinorUnits: (payouts - ledgerPayouts).toString(),
      };
    });

    return {
      byCurrency,
      unprocessedEvents,
      disputedPayments,
      generatedAt: new Date().toISOString(),
    };
  }
}
