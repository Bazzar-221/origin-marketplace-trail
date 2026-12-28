import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';
import { AdminOperationsService } from './admin-operations.service';
import {
  AdminListQueryDto,
  CreateShippingProviderDto,
  ReplyTicketAdminDto,
  UpdateExportDocumentDto,
  UpdateShipmentAdminDto,
  UpdateTicketAdminDto,
} from './dto/admin-query.dto';

@ApiTags('Admin Operations')
@ApiBearerAuth()
@Controller('admin')
export class AdminOperationsController {
  constructor(private readonly ops: AdminOperationsService) {}

  // Wholesale & RFQs
  @Get('wholesale/rfqs')
  @Permissions('wholesale:read')
  @ApiOperation({ summary: 'List wholesale RFQs' })
  listRfqs(@Query() query: AdminListQueryDto) {
    return this.ops.listRfqs(query);
  }

  @Get('wholesale/rfqs/:id')
  @Permissions('wholesale:read')
  @ApiOperation({ summary: 'Get RFQ detail with items and quotations' })
  getRfqDetail(@Param('id') id: string) {
    return this.ops.getRfqDetail(id);
  }

  @Get('wholesale/buyers')
  @Permissions('wholesale:read')
  @ApiOperation({ summary: 'List wholesale business buyers' })
  listWholesaleBuyers(@Query() query: AdminListQueryDto) {
    return this.ops.listWholesaleBuyers(query);
  }

  // Origin & Authenticity
  @Get('certifications')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'List product authenticity & origin certifications' })
  listCertifications(@Query() query: AdminListQueryDto) {
    return this.ops.listCertifications(query);
  }

  @Get('certifications/verify/:id')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'Validate a product provenance / certificate ID against PostgreSQL' })
  verifyCertification(@Param('id') id: string) {
    return this.ops.verifyProvenanceRecord(id);
  }

  // Shipping & Logistics
  @Get('shipments')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'List shipments with status and delayed filter' })
  listShipments(@Query() query: AdminListQueryDto) {
    return this.ops.listShipments(query);
  }

  @Get('shipments/:id')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'Get shipment details, tracking events, export docs, and customs records' })
  getShipmentDetail(@Param('id') id: string) {
    return this.ops.getShipmentDetail(id);
  }

  @Patch('shipments/:id')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'Update shipment status/tracking and append tracking event' })
  updateShipment(@Param('id') id: string, @Body() dto: UpdateShipmentAdminDto, @CurrentUser() user: JwtPayload) {
    return this.ops.updateShipment(id, dto, user.sub);
  }

  @Get('shipping-providers')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'List shipping providers' })
  listShippingProviders() {
    return this.ops.listShippingProviders();
  }

  @Post('shipping-providers')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'Create shipping provider' })
  createShippingProvider(@Body() dto: CreateShippingProviderDto, @CurrentUser() user: JwtPayload) {
    return this.ops.createShippingProvider(dto, user.sub);
  }

  @Get('export-documents')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'List trade and export documents' })
  listExportDocuments(@Query() query: AdminListQueryDto) {
    return this.ops.listExportDocuments(query);
  }

  @Patch('export-documents/:id')
  @Permissions('logistics.manage')
  @ApiOperation({ summary: 'Update export document status' })
  updateExportDocument(@Param('id') id: string, @Body() dto: UpdateExportDocumentDto, @CurrentUser() user: JwtPayload) {
    return this.ops.updateExportDocument(id, dto, user.sub);
  }

  // Support & Disputes
  @Get('tickets')
  @Permissions('support:read')
  @ApiOperation({ summary: 'List support tickets across buyers, sellers, and wholesale buyers' })
  listTickets(@Query() query: AdminListQueryDto) {
    return this.ops.listTickets(query);
  }

  @Get('tickets/:id')
  @Permissions('support:read')
  @ApiOperation({ summary: 'Get support ticket detail and conversation thread' })
  getTicketDetail(@Param('id') id: string) {
    return this.ops.getTicketDetail(id);
  }

  @Patch('tickets/:id')
  @Permissions('support:write')
  @ApiOperation({ summary: 'Update support ticket status, priority, or assignee' })
  updateTicket(@Param('id') id: string, @Body() dto: UpdateTicketAdminDto, @CurrentUser() user: JwtPayload) {
    return this.ops.updateTicket(id, dto, user.sub);
  }

  @Post('tickets/:id/messages')
  @Permissions('support:write')
  @ApiOperation({ summary: 'Reply to a support ticket or add an internal note' })
  replyTicket(@Param('id') id: string, @Body() dto: ReplyTicketAdminDto, @CurrentUser() user: JwtPayload) {
    return this.ops.replyTicket(id, dto, user.sub);
  }

  @Get('disputes')
  @Permissions('disputes.manage')
  @ApiOperation({ summary: 'List disputed payments and escalated dispute/claim tickets' })
  listDisputes(@Query() query: AdminListQueryDto) {
    return this.ops.listDisputes(query);
  }

  // Security, Integrations, Health
  @Get('security')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Security center: MFA posture, active sessions, security audit trail' })
  getSecurityCenter() {
    return this.ops.getSecurityCenter();
  }

  @Patch('security/sessions/:id/revoke')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Revoke an active user or administrator session' })
  revokeSession(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ops.revokeSession(id, user.sub);
  }

  @Get('integrations')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Read-only integration configuration status (no secrets exposed)' })
  getIntegrations() {
    return this.ops.getIntegrations();
  }

  @Get('system-health')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Live API, database, memory, and queue event health metrics' })
  getSystemHealth() {
    return this.ops.getSystemHealth();
  }
}
