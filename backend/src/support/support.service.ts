import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { TicketPriority, TicketStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class SupportService {
  constructor(private readonly prisma: PrismaService, private readonly emailService: EmailService) {}

  list(userId: string) {
    return this.prisma.supportTicket.findMany({
      where: { userId }, orderBy: { updatedAt: 'desc' }, take: 50,
      select: { id: true, subject: true, body: true, category: true, status: true, priority: true, createdAt: true, updatedAt: true, messages: { orderBy: { createdAt: 'asc' }, select: { id: true, authorId: true, body: true, createdAt: true } } },
    });
  }

  async create(userId: string, subject: string, body: string, category?: string) {
    const ticket = await this.prisma.supportTicket.create({ data: { userId, subject, body, category: category ?? 'GENERAL', priority: TicketPriority.NORMAL, status: TicketStatus.OPEN } });
    const administrators = await this.prisma.user.findMany({
      where: { roles: { hasSome: [UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.SUPPORT_AGENT] }, status: 'ACTIVE', emailVerified: true },
      select: { email: true },
    });
    const deliveries = await Promise.allSettled(administrators.map((admin) => this.emailService.sendSupportTicketAdminNotice(admin.email, ticket.id, ticket.subject)));
    return { ...ticket, emailDelivery: { adminNotificationsAccepted: deliveries.filter((delivery) => delivery.status === 'fulfilled').length } };
  }

  async reply(userId: string, ticketId: string, body: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id: ticketId }, select: { id: true, userId: true, status: true } });
    if (!ticket) throw new NotFoundException('Support request not found.');
    if (ticket.userId !== userId) throw new ForbiddenException('You cannot access this support request.');
    if (ticket.status === TicketStatus.CLOSED) throw new ForbiddenException('This support request is closed.');
    return this.prisma.$transaction(async (tx) => {
      const message = await tx.ticketMessage.create({ data: { ticketId, authorId: userId, body } });
      await tx.supportTicket.update({ where: { id: ticketId }, data: { status: TicketStatus.OPEN } });
      return message;
    });
  }
}
