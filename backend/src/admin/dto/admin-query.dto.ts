import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { SellerType, TicketPriority, TicketStatus, UserRole } from '@prisma/client';

export class AdminOverviewQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsIn(['day', 'week', 'month', 'year']) granularity?: 'day' | 'week' | 'month' | 'year';
}

export class AdminOperationsQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() @MaxLength(160) q?: string;
  @IsOptional() @IsIn(['VERIFICATION', 'PRODUCT_REVIEW', 'ORDERS_LOGISTICS', 'FINANCE', 'SUPPORT_DISPUTES']) category?: string;
  @IsOptional() @IsIn(['HIGH', 'MEDIUM', 'LOW']) priority?: string;
  @IsOptional() @IsString() @MaxLength(80) status?: string;
  @IsOptional() @IsIn(['priority', 'createdAt', 'updatedAt', 'status', 'title']) sortBy: 'priority' | 'createdAt' | 'updatedAt' | 'status' | 'title' = 'priority';
  @IsOptional() @IsIn(['asc', 'desc']) sortDir: 'asc' | 'desc' = 'asc';
}

export class AdminListQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 20;
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() role?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() provider?: string;
  @IsOptional() @IsString() currency?: string;
  @IsOptional() @IsString() action?: string;
  @IsOptional() @IsString() resource?: string;
  @IsOptional() @IsString() sortBy?: string;
  @IsOptional() @IsIn(['asc', 'desc']) sortDir?: 'asc' | 'desc';
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

export class UpdateStaffStatusDto {
  @IsBoolean() isActive!: boolean;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class UpdateStaffPermissionsDto {
  @IsArray() @IsString({ each: true }) permissions!: string[];
}

export class GrantRolePermissionDto {
  @IsEnum(UserRole) role!: UserRole;
  @IsString() @MinLength(2) @MaxLength(80) code!: string;
  @IsOptional() @IsString() @MaxLength(200) description?: string;
}

export class VerifySellerDocumentDto {
  @IsBoolean() verified!: boolean;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class CreateCategoryDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(140) slug?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() parentId?: string | null;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateCategoryDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() parentId?: string | null;
  @IsOptional() @IsString() @MaxLength(500) imageUrl?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) sortOrder?: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class CreateBrandDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @IsString() @MaxLength(140) slug?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(500) logoUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) country?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateBrandDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(500) logoUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) country?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class UpdateOrderStatusAdminDto {
  @IsIn([
    'PENDING_PAYMENT', 'PAID', 'PROCESSING', 'READY_FOR_SHIPMENT',
    'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUND_PENDING', 'REFUNDED',
  ])
  status!: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class PayoutDecisionDto {
  @IsIn(['approve', 'process', 'succeed', 'fail', 'cancel']) action!: 'approve' | 'process' | 'succeed' | 'fail' | 'cancel';
  @IsOptional() @IsString() @MaxLength(120) providerReference?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class RefundDecisionDto {
  @IsIn(['approve', 'reject', 'process', 'succeed', 'fail']) action!: 'approve' | 'reject' | 'process' | 'succeed' | 'fail';
  @IsOptional() @IsString() @MaxLength(120) providerReference?: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class CreateCommissionRuleDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsOptional() @IsEnum(SellerType) sellerType?: SellerType;
  @IsOptional() @IsString() sellerProfileId?: string;
  @IsOptional() @IsString() categoryId?: string;
  @Type(() => Number) @IsInt() @Min(0) @Max(5000) rateBps!: number;
  @IsOptional() @IsDateString() validFrom?: string;
  @IsOptional() @IsDateString() validUntil?: string;
}

export class ToggleCommissionRuleDto {
  @IsBoolean() isActive!: boolean;
}

export class UpdatePlatformSettingDto {
  @IsString() @MinLength(2) @MaxLength(120) key!: string;
  @IsString() @MaxLength(4000) value!: string;
}

export class UpdateShipmentAdminDto {
  @IsOptional() @IsIn(['PENDING', 'COLLECTED', 'IN_TRANSIT', 'CUSTOMS', 'DELIVERED', 'RETURNED', 'LOST']) status?: string;
  @IsOptional() @IsString() @MaxLength(120) trackingNumber?: string;
  @IsOptional() @IsString() shippingProviderId?: string;
  @IsOptional() @IsString() @MaxLength(160) location?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
}

export class CreateShippingProviderDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsString() @Matches(/^[A-Z0-9_-]{2,40}$/) code!: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(300) website?: string;
  @IsOptional() @IsBoolean() supportsTracking?: boolean;
}

export class UpdateExportDocumentDto {
  @IsIn(['DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED']) status!: string;
  @IsOptional() @IsString() @MaxLength(120) referenceNumber?: string;
  @IsOptional() @IsString() @MaxLength(500) notes?: string;
}

export class UpdateTicketAdminDto {
  @IsOptional() @IsEnum(TicketStatus) status?: TicketStatus;
  @IsOptional() @IsEnum(TicketPriority) priority?: TicketPriority;
  @IsOptional() @IsString() assignedToId?: string | null;
}

export class ReplyTicketAdminDto {
  @IsString() @MinLength(1) @MaxLength(10000) body!: string;
  @IsOptional() @IsBoolean() isInternal?: boolean;
}
