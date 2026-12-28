import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { Throttle } from '@nestjs/throttler';
import { AdminService } from './admin.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { Permissions } from '../common/decorators/permissions.decorator';
import { AdminAnalyticsService, ReportType } from './admin-analytics.service';
import {
  AdminListQueryDto,
  AdminOperationsQueryDto,
  AdminOverviewQueryDto,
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
import { Public } from '../common/decorators/public.decorator';
import { UserRole } from '@prisma/client';
import { EmailService } from '../email/email.service';

const INVITABLE_ROLES = [
  UserRole.PLATFORM_ADMIN, UserRole.USER_ADMIN, UserRole.PRODUCT_ADMIN,
  UserRole.OPERATIONS_ADMIN, UserRole.WAREHOUSE_OPERATOR, UserRole.LOGISTICS_MANAGER,
  UserRole.FINANCE_MANAGER, UserRole.SUPPORT_AGENT,
];

class CreateStaffInvitationDto {
  @ApiProperty() @IsEmail() @MaxLength(254) email!: string;
  @ApiProperty({ enum: INVITABLE_ROLES }) @IsIn(INVITABLE_ROLES) role!: UserRole;
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(160) fullName!: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() @MaxLength(100) department?: string;
}

class AcceptStaffInvitationDto {
  @ApiProperty() @IsString() @MinLength(32) token!: string;
  @ApiProperty({ minLength: 12, maxLength: 72 }) @IsString() @MinLength(12) @MaxLength(72) password!: string;
}

class ModerateProductDto {
  @IsOptional() @IsBoolean() approve?: boolean;
  @IsOptional() @IsIn(['approve', 'reject', 'request_changes', 'suspend', 'restore'])
  action?: 'approve' | 'reject' | 'request_changes' | 'suspend' | 'restore';
  @IsOptional() @IsString() reason?: string;
}

class VerifySupplierDto {
  @IsOptional() @IsBoolean() approve?: boolean;
  @IsOptional() @IsIn(['approve', 'reject', 'request_info', 'suspend'])
  action?: 'approve' | 'reject' | 'request_info' | 'suspend';
  @IsOptional() @IsString() reason?: string;
}

class UpdateAccountStatusDto {
  @IsString() status!: string;
  @IsOptional() @IsString() reason?: string;
}

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly analytics: AdminAnalyticsService,
    private readonly emailService: EmailService,
  ) {}

  // Access & Identity
  @Get('me/access')
  @Roles(
    UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN, UserRole.USER_ADMIN,
    UserRole.PRODUCT_ADMIN, UserRole.OPERATIONS_ADMIN, UserRole.WAREHOUSE_OPERATOR,
    UserRole.LOGISTICS_MANAGER, UserRole.FINANCE_MANAGER, UserRole.SUPPORT_AGENT,
  )
  @ApiOperation({ summary: 'Return the authenticated staff member permissions for UI navigation' })
  getMyAccess(@CurrentUser() user: JwtPayload) {
    return this.adminService.getAdminAccess(user.sub, user.role);
  }

  @Post('email/test')
  @Roles(UserRole.SUPER_ADMIN)
  @Throttle({ default: { limit: 2, ttl: 60000 } })
  @ApiOperation({ summary: 'Send a development-only provider test message to the authenticated platform owner' })
  async sendDevelopmentEmailTest(@CurrentUser() user: JwtPayload) {
    await this.emailService.sendDevelopmentTest(user.email);
    return { accepted: true };
  }

  // Executive Dashboard, Operations Center, Analytics, Reports
  @Get('overview')
  @Permissions('dashboard:read')
  @ApiOperation({ summary: 'Executive dashboard metrics, trends, alerts, and recent activity' })
  overview(@Query() query: AdminOverviewQueryDto) {
    return this.analytics.overview(query);
  }

  @Get('operations-center')
  @Permissions('dashboard:read')
  @ApiOperation({ summary: 'Centralized marketplace operations queue requiring attention' })
  async operationsCenter(@Query() query: AdminOperationsQueryDto, @CurrentUser() user: JwtPayload) {
    const access = await this.adminService.getAdminAccess(user.sub, user.role);
    return this.analytics.operationsCenter(query, access.permissions);
  }

  @Get('analytics')
  @Permissions('dashboard:read')
  @ApiOperation({ summary: 'Marketplace-wide analytics and insights' })
  analyticsInsights(@Query() query: AdminOverviewQueryDto) {
    return this.analytics.analyticsInsights(query);
  }

  @Get('reports/:type/export')
  @Permissions('dashboard:read')
  @ApiOperation({ summary: 'Export real marketplace records as CSV' })
  async exportReport(
    @Param('type') type: ReportType,
    @Query() query: AdminOverviewQueryDto,
    @Res() res: Response,
  ) {
    const { filename, csv } = await this.analytics.exportCsvReport(type, query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(csv);
  }

  // Staff, Invitations, Roles & Permissions
  @Post('staff/invitations')
  @Permissions('staff.manage')
  @ApiOperation({ summary: 'Invite an administrator or staff member; invitations expire after 48 hours' })
  createStaffInvitation(@Body() dto: CreateStaffInvitationDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.createStaffInvitation(dto, user.sub);
  }

  @Get('staff/invitations')
  @Permissions('staff.manage')
  @ApiOperation({ summary: 'List staff invitations' })
  listInvitations() {
    return this.adminService.listInvitations();
  }

  @Public()
  @Post('staff/invitations/accept')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  @ApiOperation({ summary: 'Accept an invitation and enroll an authenticator app for MFA' })
  acceptStaffInvitation(@Body() dto: AcceptStaffInvitationDto) {
    return this.adminService.acceptStaffInvitation(dto.token, dto.password);
  }

  @Get('staff')
  @Permissions('staff.manage')
  @ApiOperation({ summary: 'List staff profiles and account security status' })
  listStaff(@Query() query: AdminListQueryDto) {
    return this.adminService.listStaff(query);
  }

  @Patch('staff/:id/status')
  @Permissions('staff.manage')
  @ApiOperation({ summary: 'Deactivate or reactivate a staff member' })
  updateStaffStatus(@Param('id') id: string, @Body() dto: UpdateStaffStatusDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updateStaffStatus(id, dto, user.sub);
  }

  @Patch('staff/:id/permissions')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'Update granular permissions assigned to a staff profile' })
  updateStaffPermissions(@Param('id') id: string, @Body() dto: UpdateStaffPermissionsDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updateStaffPermissions(id, dto, user.sub);
  }

  @Get('roles-permissions')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'View roles, default permissions, and explicit role permission grants' })
  getRolesAndPermissions() {
    return this.adminService.getRolesAndPermissions();
  }

  @Post('roles-permissions')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'Grant a permission code to a staff role' })
  grantRolePermission(@Body() dto: GrantRolePermissionDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.grantRolePermission(dto, user.sub);
  }

  @Delete('roles-permissions/:id')
  @Permissions('roles.manage')
  @ApiOperation({ summary: 'Revoke a role permission grant' })
  revokeRolePermission(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminService.revokeRolePermission(id, user.sub);
  }

  // Audit Logs
  @Get('audit-logs')
  @Permissions('audit.read')
  @ApiOperation({ summary: 'List tamper-resistant administrative audit logs' })
  listAuditLogs(@Query() query: AdminListQueryDto) {
    return this.adminService.listAuditLogs(query);
  }

  @Get('settings')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'List platform settings with sensitive values redacted' })
  listPlatformSettings() {
    return this.adminService.listPlatformSettings();
  }

  @Patch('settings')
  @Permissions('settings.manage')
  @ApiOperation({ summary: 'Update an auditable non-secret platform setting' })
  updatePlatformSetting(@Body() dto: UpdatePlatformSettingDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updatePlatformSetting(dto, user.sub);
  }

  // Users & Accounts
  @Get('users')
  @Permissions('users.read')
  @ApiOperation({ summary: 'List all users with search, role, and status filters' })
  listUsers(@Query() query: AdminListQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Get('users/:id')
  @Permissions('users.read')
  @ApiOperation({ summary: 'Get detailed user profile, order history, and activity' })
  getUserDetail(@Param('id') id: string) {
    return this.adminService.getUserDetail(id);
  }

  @Patch('users/:id/status')
  @Permissions('users.manage')
  @ApiOperation({ summary: 'Update user account status with audit log' })
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.updateUserStatus(id, dto.status, user.sub, dto.reason);
  }

  // Orders Management
  @Get('orders')
  @Permissions('orders.read')
  @ApiOperation({ summary: 'List all orders with search and status filter' })
  listOrders(@Query() query: AdminListQueryDto) {
    return this.adminService.listOrders(query);
  }

  @Get('orders/:id')
  @Permissions('orders.read')
  @ApiOperation({ summary: 'Get detailed order record with seller orders, items, payments, and shipments' })
  getOrderDetail(@Param('id') id: string) {
    return this.adminService.getOrderDetail(id);
  }

  @Patch('orders/:id/status')
  @Permissions('orders.manage')
  @ApiOperation({ summary: 'Update order status with audit log' })
  updateOrderStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusAdminDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updateOrderStatus(id, dto, user.sub);
  }

  // Products & Catalog Review
  @Get('products/pending')
  @Permissions('products.review')
  @ApiOperation({ summary: 'List products pending approval' })
  pendingProducts(@Query() query: AdminListQueryDto) {
    return this.adminService.getPendingProducts(query);
  }

  @Get('products')
  @Permissions('products.review')
  @ApiOperation({ summary: 'List all products with status and search filters' })
  listProducts(@Query() query: AdminListQueryDto) {
    return this.adminService.listProducts(query);
  }

  @Get('products/:id')
  @Permissions('products.review')
  @ApiOperation({ summary: 'Get detailed product submission with images, attributes, certifications, and history' })
  getProductDetail(@Param('id') id: string) {
    return this.adminService.getProductDetail(id);
  }

  @Patch('products/:id/approve')
  @Permissions('products.review')
  @ApiOperation({ summary: 'Approve, reject, request changes, suspend, or restore a product' })
  approveProduct(
    @Param('id') id: string,
    @Body() dto: ModerateProductDto,
    @CurrentUser() user: JwtPayload,
  ) {
    if (dto.action) {
      return this.adminService.moderateProduct(id, dto.action, user.sub, dto.reason);
    }
    return this.adminService.approveProduct(id, dto.approve === true, user.sub, dto.reason);
  }

  // Categories & Brands
  @Get('categories')
  @Permissions('products.review')
  @ApiOperation({ summary: 'List product categories' })
  listCategories() {
    return this.adminService.listCategories();
  }

  @Post('categories')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'Create a product category' })
  createCategory(@Body() dto: CreateCategoryDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.createCategory(dto, user.sub);
  }

  @Patch('categories/:id')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'Update a product category' })
  updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updateCategory(id, dto, user.sub);
  }

  @Get('brands')
  @Permissions('products.review')
  @ApiOperation({ summary: 'List marketplace brands' })
  listBrands() {
    return this.adminService.listBrands();
  }

  @Post('brands')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'Create a brand' })
  createBrand(@Body() dto: CreateBrandDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.createBrand(dto, user.sub);
  }

  @Patch('brands/:id')
  @Permissions('content.manage')
  @ApiOperation({ summary: 'Update a brand' })
  updateBrand(@Param('id') id: string, @Body() dto: UpdateBrandDto, @CurrentUser() user: JwtPayload) {
    return this.adminService.updateBrand(id, dto, user.sub);
  }

  // Seller Verification
  @Get('suppliers/pending')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'List suppliers pending verification' })
  pendingSuppliers(@Query() query: AdminListQueryDto) {
    return this.adminService.getPendingSuppliers(query);
  }

  @Get('suppliers')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'List all suppliers with verification status and type filters' })
  listSuppliers(@Query() query: AdminListQueryDto) {
    return this.adminService.listSuppliers(query);
  }

  @Get('suppliers/:id')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Get detailed seller verification profile, documents, and history' })
  getSupplierDetail(@Param('id') id: string) {
    return this.adminService.getSupplierDetail(id);
  }

  @Patch('suppliers/:id/verify')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Approve, reject, request info, or suspend a supplier' })
  verifySupplier(
    @Param('id') id: string,
    @Body() dto: VerifySupplierDto,
    @CurrentUser() user: JwtPayload,
  ) {
    const action = dto.action ?? (dto.approve ? 'approve' : 'reject');
    return this.adminService.verifySupplier(id, action, user.sub, dto.reason);
  }

  @Patch('seller-documents/:documentId')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Mark a seller verification document as verified or rejected with notes' })
  verifySellerDocument(
    @Param('documentId') id: string,
    @Body() dto: VerifySellerDocumentDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.verifySellerDocument(id, dto, user.sub);
  }

  @Get('seller-documents/:documentId/download')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Create a short-lived download URL for a seller verification document' })
  getSellerDocumentDownloadUrl(@Param('documentId') id: string) {
    return this.adminService.getSellerVerificationDocumentDownloadUrl(id);
  }

  // Wholesale business verification
  @Get('wholesale/businesses/pending')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'List wholesale business profiles awaiting verification' })
  pendingWholesaleBusinesses(@Query() query: AdminListQueryDto) {
    return this.adminService.getPendingWholesaleBusinesses(query);
  }

  @Patch('wholesale/businesses/:id/verify')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Approve, reject, or request information for a wholesale business profile' })
  verifyWholesaleBusiness(@Param('id') id: string, @Body() dto: VerifySupplierDto, @CurrentUser() user: JwtPayload) {
    const action = dto.action === 'suspend' ? 'reject' : (dto.action ?? (dto.approve ? 'approve' : 'reject'));
    return this.adminService.verifyWholesaleBusiness(id, action, user.sub, dto.reason);
  }

  @Get('wholesale-business-documents/:documentId/download')
  @Permissions('sellers.verify')
  @ApiOperation({ summary: 'Create a short-lived download URL for a wholesale business verification document' })
  getWholesaleBusinessDocumentDownloadUrl(@Param('documentId') id: string) {
    return this.adminService.getWholesaleBusinessDocumentDownloadUrl(id);
  }
}
