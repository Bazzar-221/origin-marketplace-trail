import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BuyerType,
  PaymentStatus,
  ShipmentStatus,
  TicketPriority,
  TicketStatus,
  UserRole,
  WholesaleRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AppConfig, isAdminMfaEnabled } from '../config/configuration';
import {
  AdminListQueryDto,
  CreateShippingProviderDto,
  ReplyTicketAdminDto,
  UpdateExportDocumentDto,
  UpdateShipmentAdminDto,
  UpdateTicketAdminDto,
} from './dto/admin-query.dto';

@Injectable()
export class AdminOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<AppConfig>,
  ) {}

  // ---------------------------------------------------------------------------
  // Wholesale & RFQs
  // ---------------------------------------------------------------------------

  async listRfqs(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const where = {
      ...(status && Object.values(WholesaleRequestStatus).includes(status as WholesaleRequestStatus)
        ? { status: status as WholesaleRequestStatus }
        : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { title: { contains: q, mode: 'insensitive' as const } },
          { businessProfile: { is: { businessName: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.wholesaleRequest.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          businessProfile: { select: { id: true, businessName: true, country: true, verificationStatus: true } },
          _count: { select: { items: true, quotations: true } },
        },
      }),
      this.prisma.wholesaleRequest.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getRfqDetail(id: string) {
    const rfq = await this.prisma.wholesaleRequest.findUnique({
      where: { id },
      include: {
        businessProfile: {
          include: { buyerProfile: { select: { displayName: true, user: { select: { email: true } } } } },
        },
        items: { include: { product: { select: { id: true, name: true, moq: true, priceCurrency: true, wholesalePriceMinorUnits: true } } } },
        quotations: {
          orderBy: { createdAt: 'desc' },
          include: {
            sellerProfile: { select: { id: true, businessName: true, country: true, verificationStatus: true } },
            items: true,
          },
        },
      },
    });
    if (!rfq) throw new NotFoundException('Wholesale RFQ not found.');
    return rfq;
  }

  async listWholesaleBuyers(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const where = {
      buyerProfile: { is: { buyerType: BuyerType.BUSINESS } },
      ...(status ? { verificationStatus: status } : {}),
      ...(q ? {
        OR: [
          { businessName: { contains: q, mode: 'insensitive' as const } },
          { country: { contains: q, mode: 'insensitive' as const } },
          { registrationNumber: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.businessProfile.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          buyerProfile: { select: { displayName: true, user: { select: { id: true, email: true, status: true, emailVerified: true } } } },
          _count: { select: { rfqs: true, documents: true } },
        },
      }),
      this.prisma.businessProfile.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // ---------------------------------------------------------------------------
  // Origin & Authenticity (Product Certifications & genuine DB lookup)
  // ---------------------------------------------------------------------------

  async listCertifications(query: AdminListQueryDto) {
    const { page, limit, q } = query;
    const where = q ? {
      OR: [
        { id: { contains: q, mode: 'insensitive' as const } },
        { name: { contains: q, mode: 'insensitive' as const } },
        { issuedBy: { contains: q, mode: 'insensitive' as const } },
        { product: { is: { name: { contains: q, mode: 'insensitive' as const } } } },
      ],
    } : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.productCertification.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          product: {
            select: {
              id: true, name: true, slug: true, countryOfOrigin: true, status: true,
              seller: { select: { id: true, businessName: true, region: true, city: true, verificationStatus: true, sellerType: true } },
            },
          },
        },
      }),
      this.prisma.productCertification.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async verifyProvenanceRecord(recordId: string) {
    const cert = await this.prisma.productCertification.findUnique({
      where: { id: recordId.trim() },
      include: {
        product: {
          select: {
            id: true, name: true, slug: true, countryOfOrigin: true, status: true, artisanStory: true,
            attributes: { select: { name: true, value: true } },
            seller: {
              select: {
                id: true, businessName: true, sellerType: true, country: true, region: true, city: true,
                craftingTechniques: true, materialsUsed: true, verificationStatus: true, verifiedAt: true,
              },
            },
          },
        },
      },
    });
    if (!cert) {
      return { verified: false, message: 'No matching authenticity certificate record was found in the database.' };
    }
    const isExpired = cert.expiresAt ? cert.expiresAt < new Date() : false;
    return {
      verified: !isExpired && cert.product.seller.verificationStatus === 'APPROVED',
      expired: isExpired,
      certificate: cert,
      verificationUrl: `/verify/${encodeURIComponent(cert.id)}`,
    };
  }

  // ---------------------------------------------------------------------------
  // Shipping, Logistics & Export Documents
  // ---------------------------------------------------------------------------

  async listShipments(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const now = new Date();
    const where = {
      ...(status === 'DELAYED'
        ? { estimatedDelivery: { lt: now }, status: { notIn: [ShipmentStatus.DELIVERED, ShipmentStatus.LOST, ShipmentStatus.RETURNED] } }
        : status && Object.values(ShipmentStatus).includes(status as ShipmentStatus)
          ? { status: status as ShipmentStatus }
          : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { reference: { contains: q, mode: 'insensitive' as const } },
          { trackingNumber: { contains: q, mode: 'insensitive' as const } },
          { destinationCountry: { contains: q, mode: 'insensitive' as const } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.shipment.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: {
          shippingProvider: { select: { id: true, name: true, code: true } },
          sellerOrder: {
            select: {
              id: true, orderId: true, status: true,
              sellerProfile: { select: { businessName: true } },
            },
          },
          _count: { select: { trackingEvents: true, exportDocuments: true } },
        },
      }),
      this.prisma.shipment.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getShipmentDetail(id: string) {
    const shipment = await this.prisma.shipment.findUnique({
      where: { id },
      include: {
        shippingProvider: true,
        trackingEvents: { orderBy: { occurredAt: 'desc' } },
        exportDocuments: { orderBy: { createdAt: 'desc' } },
        deliveryConfirmation: true,
        sellerOrder: {
          include: {
            sellerProfile: { select: { businessName: true, country: true } },
            order: { select: { id: true, status: true, buyer: { select: { displayName: true } } } },
          },
        },
      },
    });
    if (!shipment) throw new NotFoundException('Shipment not found.');
    const customsRecords = await this.prisma.customsRecord.findMany({
      where: { shipmentId: id }, orderBy: { createdAt: 'desc' },
    });
    return { ...shipment, customsRecords };
  }

  async updateShipment(id: string, dto: UpdateShipmentAdminDto, adminId: string) {
    const existing = await this.prisma.shipment.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Shipment not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.shipment.update({
        where: { id },
        data: {
          ...(dto.status ? { status: dto.status as ShipmentStatus } : {}),
          ...(dto.trackingNumber !== undefined ? { trackingNumber: dto.trackingNumber } : {}),
          ...(dto.shippingProviderId !== undefined ? { shippingProviderId: dto.shippingProviderId } : {}),
          ...(dto.status === 'IN_TRANSIT' && !existing.shippedAt ? { shippedAt: new Date() } : {}),
          ...(dto.status === 'DELIVERED' && !existing.deliveredAt ? { deliveredAt: new Date() } : {}),
        },
      });
      if (dto.status || dto.description) {
        await tx.shipmentTrackingEvent.create({
          data: {
            shipmentId: id,
            status: dto.status ?? existing.status,
            location: dto.location ?? null,
            description: dto.description ?? `Updated by administrator`,
            occurredAt: new Date(),
            source: 'manual',
          },
        });
      }
      await tx.auditLog.create({
        data: {
          userId: adminId,
          action: 'SHIPMENT_UPDATED',
          resource: 'Shipment',
          resourceId: id,
          metadata: { previousStatus: existing.status, newStatus: dto.status, trackingNumber: dto.trackingNumber },
        },
      });
      return updated;
    });
  }

  async listShippingProviders() {
    return { items: await this.prisma.shippingProvider.findMany({ orderBy: { name: 'asc' } }) };
  }

  async createShippingProvider(dto: CreateShippingProviderDto, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const provider = await tx.shippingProvider.create({
        data: {
          name: dto.name.trim(),
          code: dto.code.trim().toUpperCase(),
          description: dto.description?.trim() ?? null,
          website: dto.website?.trim() ?? null,
          supportsTracking: dto.supportsTracking ?? false,
        },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'SHIPPING_PROVIDER_CREATED', resource: 'ShippingProvider', resourceId: provider.id, metadata: { code: provider.code } },
      });
      return provider;
    });
  }

  async listExportDocuments(query: AdminListQueryDto) {
    const { page, limit, q, status } = query;
    const where = {
      ...(status ? { status } : {}),
      ...(q ? {
        OR: [
          { referenceNumber: { contains: q, mode: 'insensitive' as const } },
          { documentType: { contains: q, mode: 'insensitive' as const } },
          { shipment: { is: { reference: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.exportDocument.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: { createdAt: 'desc' },
        include: { shipment: { select: { id: true, reference: true, originCountry: true, destinationCountry: true, status: true } } },
      }),
      this.prisma.exportDocument.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async updateExportDocument(id: string, dto: UpdateExportDocumentDto, adminId: string) {
    const existing = await this.prisma.exportDocument.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Export document not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.exportDocument.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.referenceNumber !== undefined ? { referenceNumber: dto.referenceNumber } : {}),
          ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
          ...(dto.status === 'APPROVED' ? { approvedAt: new Date() } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId, action: 'EXPORT_DOCUMENT_UPDATED', resource: 'ExportDocument', resourceId: id,
          metadata: { previousStatus: existing.status, newStatus: dto.status, notes: dto.notes },
        },
      });
      return updated;
    });
  }

  // ---------------------------------------------------------------------------
  // Support Tickets & Disputes Inbox
  // ---------------------------------------------------------------------------

  async listTickets(query: AdminListQueryDto) {
    const { page, limit, q, status, category } = query;
    const where = {
      ...(status && Object.values(TicketStatus).includes(status as TicketStatus) ? { status: status as TicketStatus } : {}),
      ...(category ? { category: { equals: category, mode: 'insensitive' as const } } : {}),
      ...(q ? {
        OR: [
          { id: { contains: q, mode: 'insensitive' as const } },
          { subject: { contains: q, mode: 'insensitive' as const } },
          { user: { is: { email: { contains: q, mode: 'insensitive' as const } } } },
        ],
      } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.supportTicket.findMany({
        where, skip: (page - 1) * limit, take: limit, orderBy: [{ priority: 'desc' }, { updatedAt: 'desc' }],
        include: {
          user: { select: { id: true, email: true, roles: true } },
          assignedTo: { select: { id: true, email: true } },
          _count: { select: { messages: true } },
        },
      }),
      this.prisma.supportTicket.count({ where }),
    ]);
    return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getTicketDetail(id: string) {
    const ticket = await this.prisma.supportTicket.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, roles: true, status: true } },
        assignedTo: { select: { id: true, email: true } },
        messages: {
          orderBy: { createdAt: 'asc' },
          include: { author: { select: { id: true, email: true, roles: true } } },
        },
        attachments: true,
      },
    });
    if (!ticket) throw new NotFoundException('Support ticket not found.');
    return ticket;
  }

  async updateTicket(id: string, dto: UpdateTicketAdminDto, adminId: string) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support ticket not found.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.supportTicket.update({
        where: { id },
        data: {
          ...(dto.status ? { status: dto.status } : {}),
          ...(dto.priority ? { priority: dto.priority } : {}),
          ...(dto.assignedToId !== undefined ? { assignedToId: dto.assignedToId } : {}),
          ...(dto.status === TicketStatus.RESOLVED ? { resolvedAt: new Date() } : {}),
          ...(dto.status === TicketStatus.CLOSED ? { closedAt: new Date() } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          userId: adminId, action: 'SUPPORT_TICKET_UPDATED', resource: 'SupportTicket', resourceId: id,
          metadata: { previousStatus: existing.status, newStatus: dto.status, priority: dto.priority, assignedToId: dto.assignedToId },
        },
      });
      return updated;
    });
  }

  async replyTicket(id: string, dto: ReplyTicketAdminDto, adminId: string) {
    const existing = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Support ticket not found.');
    return this.prisma.$transaction(async (tx) => {
      const message = await tx.ticketMessage.create({
        data: { ticketId: id, authorId: adminId, body: dto.body.trim(), isInternal: dto.isInternal ?? false },
        include: { author: { select: { id: true, email: true, roles: true } } },
      });
      if (!dto.isInternal && existing.status === TicketStatus.OPEN) {
        await tx.supportTicket.update({ where: { id }, data: { status: TicketStatus.IN_PROGRESS } });
      }
      return message;
    });
  }

  async listDisputes(query: AdminListQueryDto) {
    const { page, limit } = query;
    const [disputedPayments, disputeTickets] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where: { status: PaymentStatus.DISPUTED },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: { order: { select: { id: true, buyer: { select: { displayName: true, user: { select: { email: true } } } } } } },
      }),
      this.prisma.supportTicket.findMany({
        where: {
          OR: [
            { category: { contains: 'DISPUTE', mode: 'insensitive' } },
            { category: { contains: 'CLAIM', mode: 'insensitive' } },
            { status: TicketStatus.ESCALATED },
          ],
        },
        take: limit,
        orderBy: { updatedAt: 'desc' },
        include: { user: { select: { email: true } }, assignedTo: { select: { email: true } } },
      }),
    ]);
    return { disputedPayments, disputeTickets };
  }

  // ---------------------------------------------------------------------------
  // Security Center, Integrations & System Health
  // ---------------------------------------------------------------------------

  async getSecurityCenter() {
    const now = new Date();
    const [activeSessions, staffSecurity, securityLogs] = await this.prisma.$transaction([
      this.prisma.userSession.findMany({
        where: { revokedAt: null, expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
        take: 50,
        select: {
          id: true, userId: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true,
          user: { select: { email: true, roles: true, status: true } },
        },
      }),
      this.prisma.staffProfile.findMany({
        select: {
          id: true, fullName: true, isActive: true, mfaEnabled: true, updatedAt: true,
          user: { select: { id: true, email: true, roles: true, emailVerified: true, status: true } },
        },
      }),
      this.prisma.auditLog.findMany({
        where: {
          OR: [
            { action: { contains: 'MFA' } },
            { action: { contains: 'SESSION' } },
            { action: { contains: 'STAFF' } },
            { action: { contains: 'ROLE' } },
            { action: { contains: 'PERMISSION' } },
            { action: { contains: 'USER_STATUS' } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
        include: { user: { select: { email: true } } },
      }),
    ]);

    return {
      mfaEnforcementEnabled: isAdminMfaEnabled(this.config),
      nodeEnv: this.config.get('nodeEnv', { infer: true }),
      bootstrapTokenConfigured: Boolean(this.config.get('security.adminMfaBootstrapToken', { infer: true })),
      activeSessions,
      staffSecurity,
      securityLogs,
    };
  }

  async revokeSession(sessionId: string, adminId: string) {
    const session = await this.prisma.userSession.findUnique({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Session not found.');
    if (session.revokedAt) throw new BadRequestException('Session is already revoked.');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.userSession.update({
        where: { id: sessionId },
        data: { revokedAt: new Date() },
        select: { id: true, userId: true, revokedAt: true },
      });
      await tx.auditLog.create({
        data: { userId: adminId, action: 'SESSION_REVOKED', resource: 'UserSession', resourceId: sessionId, metadata: { targetUserId: session.userId } },
      });
      return updated;
    });
  }

  getIntegrations() {
    // NEVER return API keys, secrets, tokens, or passwords.
    return {
      items: [
        {
          id: 'chapa',
          name: 'Chapa Payment Gateway',
          category: 'Payments',
          enabled: Boolean(this.config.get('chapa.enabled', { infer: true })),
          configured: Boolean(this.config.get('chapa.secretKey', { infer: true }) && this.config.get('chapa.webhookSecret', { infer: true })),
          mode: this.config.get('chapa.webhookAuthMode', { infer: true }) ?? 'hmac',
          realPaymentsEnabled: Boolean(this.config.get('features.realPaymentsEnabled', { infer: true })),
        },
        {
          id: 'telebirr',
          name: 'Telebirr Merchant API',
          category: 'Payments',
          enabled: Boolean(this.config.get('telebirr.enabled', { infer: true })),
          configured: Boolean(this.config.get('telebirr.appId', { infer: true }) && this.config.get('telebirr.shortCode', { infer: true })),
          mode: 'rsa-signed',
          realPaymentsEnabled: Boolean(this.config.get('features.realPaymentsEnabled', { infer: true })),
        },
        {
          id: 'email',
          name: 'Transactional Email',
          category: 'Email',
          provider: this.config.get('email.provider', { infer: true }) ?? (this.config.get('nodeEnv', { infer: true }) === 'production' ? 'resend' : 'smtp'),
          enabled: Boolean(this.config.get('email.provider', { infer: true }) || this.config.get('email.smtp.host', { infer: true }) || this.config.get('email.resendApiKey', { infer: true })),
          configured: Boolean(this.config.get('email.fromEmail', { infer: true }) && (
            this.config.get('email.resendApiKey', { infer: true }) ||
            (this.config.get('email.smtp.host', { infer: true }) && this.config.get('email.smtp.user', { infer: true }) && this.config.get('email.smtp.password', { infer: true }))
          )),
          senderAddress: this.config.get('email.fromEmail', { infer: true }) ?? null,
        },
        {
          id: 's3',
          name: 'S3-Compatible Object Storage',
          category: 'Storage',
          enabled: Boolean(this.config.get('s3.bucket', { infer: true })),
          configured: Boolean(this.config.get('s3.endpoint', { infer: true }) && this.config.get('s3.accessKeyId', { infer: true })),
          bucket: this.config.get('s3.bucket', { infer: true }) ?? null,
          region: this.config.get('s3.region', { infer: true }) ?? null,
        },
        {
          id: 'redis',
          name: 'Redis Queue & Cache',
          category: 'Infrastructure',
          enabled: Boolean(this.config.get('redis.host', { infer: true })),
          configured: Boolean(this.config.get('redis.host', { infer: true })),
          host: this.config.get('redis.host', { infer: true }) ?? 'localhost',
          port: this.config.get('redis.port', { infer: true }) ?? 6379,
        },
      ],
      features: {
        payoutsEnabled: Boolean(this.config.get('features.payoutsEnabled', { infer: true })),
        realPaymentsEnabled: Boolean(this.config.get('features.realPaymentsEnabled', { infer: true })),
        defaultCommissionBps: this.config.get('platform.defaultCommissionBps', { infer: true }) ?? 1500,
        adminMfaEnabled: isAdminMfaEnabled(this.config),
      },
    };
  }

  async getSystemHealth() {
    const start = Date.now();
    let dbHealthy = false;
    let dbLatencyMs = 0;
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dbHealthy = true;
      dbLatencyMs = Date.now() - start;
    } catch {
      dbHealthy = false;
      dbLatencyMs = Date.now() - start;
    }

    const [
      users, orders, products, payments, unprocessedPaymentEvents, failedPayments24h,
      activeSessions, adminCount,
    ] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.order.count(),
      this.prisma.product.count(),
      this.prisma.payment.count(),
      this.prisma.paymentEvent.count({ where: { processed: false } }),
      this.prisma.payment.count({ where: { status: PaymentStatus.FAILED, updatedAt: { gte: new Date(Date.now() - 86400000) } } }),
      this.prisma.userSession.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      this.prisma.user.count({ where: { roles: { hasSome: [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN] } } }),
    ]);

    const mem = process.memoryUsage();
    return {
      status: dbHealthy ? 'HEALTHY' : 'DEGRADED',
      checkedAt: new Date().toISOString(),
      environment: this.config.get('nodeEnv', { infer: true }) ?? 'unknown',
      uptimeSeconds: Math.floor(process.uptime()),
      database: { healthy: dbHealthy, latencyMs: dbLatencyMs },
      process: {
        nodeVersion: process.version,
        rssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
        heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
        heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
      },
      metrics: {
        users, orders, products, payments,
        unprocessedPaymentEvents, failedPayments24h, activeSessions, adminCount,
      },
    };
  }
}
