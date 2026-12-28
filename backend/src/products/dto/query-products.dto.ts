import { IsOptional, IsString, IsInt, IsNumber, Min, IsIn, IsArray } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

const SELLER_TYPES = [
  'INDIVIDUAL_ARTISAN',
  'ARTISAN_COOPERATIVE',
  'BRAND',
  'MANUFACTURER',
  'WHOLESALER',
  'AGRICULTURAL_SUPPLIER',
] as const;

export class QueryProductsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() q?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() supplierId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() origin?: string;

  @ApiPropertyOptional({ description: 'Min wholesale price in major units, e.g. 10' })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) minPrice?: number;

  @ApiPropertyOptional({ description: 'Max wholesale price in major units, e.g. 100' })
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) maxPrice?: number;

  @ApiPropertyOptional({ description: 'Max MOQ' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxMoq?: number;

  @ApiPropertyOptional({ description: 'Min MOQ' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) minMoq?: number;

  /**
   * Comma-separated certification names to match (product must have at least one).
   * Example: Organic,Fair+Trade
   */
  @ApiPropertyOptional({ description: 'Comma-separated certification names (product must have at least one)' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.split(',').map((s: string) => s.trim()).filter(Boolean) : value)
  @IsArray()
  @IsString({ each: true })
  certifications?: string[];

  /**
   * Comma-separated SellerType values.
   * Valid values: INDIVIDUAL_ARTISAN, ARTISAN_COOPERATIVE, BRAND, MANUFACTURER, WHOLESALER, AGRICULTURAL_SUPPLIER
   */
  @ApiPropertyOptional({ description: 'Comma-separated seller type values', isArray: true })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.split(',').map((s: string) => s.trim()).filter(Boolean) : value)
  @IsArray()
  @IsIn(SELLER_TYPES, { each: true })
  sellerTypes?: string[];

  /** Filter to only show products from APPROVED sellers (always true for public; kept for explicitness). */
  @ApiPropertyOptional({ description: 'Show only products from APPROVED verified sellers' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => value === 'true' || value === true)
  verifiedOnly?: boolean;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit: number = 20;

  @ApiPropertyOptional({ enum: ['createdAt', 'price', 'name', 'rating', 'popular'] })
  @IsOptional() @IsIn(['createdAt', 'price', 'name', 'rating', 'popular']) sortBy: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional() @IsIn(['asc', 'desc']) sortDir: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ enum: ['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'ARCHIVED'] })
  @IsOptional() @IsIn(['DRAFT', 'PENDING_APPROVAL', 'ACTIVE', 'REJECTED', 'ARCHIVED']) status?: string;

  @ApiPropertyOptional({ enum: ['in_stock', 'out_of_stock'] })
  @IsOptional() @IsIn(['in_stock', 'out_of_stock']) inventoryStatus?: 'in_stock' | 'out_of_stock';

  @ApiPropertyOptional({ enum: ['changes_requested', 'suspended'] })
  @IsOptional() @IsIn(['changes_requested', 'suspended']) reviewState?: 'changes_requested' | 'suspended';
}
