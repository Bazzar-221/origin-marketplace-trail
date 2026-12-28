import {
  IsString, MinLength, MaxLength, IsNumber, Min, IsOptional,
  IsInt, IsPositive, IsIn, IsObject, IsArray, ArrayMaxSize,
  IsBoolean, ValidateNested,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { PartialType } from '@nestjs/mapped-types';

export class ProductVariantInputDto {
  @IsString() @MinLength(1) @MaxLength(160) name: string;
  @IsOptional() @IsString() @MaxLength(100) sku?: string;
  @IsOptional() @IsString() wholesalePrice?: string;
  @IsOptional() @IsString() retailPrice?: string;
  @IsOptional() @IsString() @IsIn(['USD', 'EUR', 'GBP', 'ETB']) priceCurrency?: string;
  @IsOptional() @IsInt() @Min(1) @Type(() => Number) moq?: number;
  @IsInt() @Min(0) @Type(() => Number) stockQuantity: number;
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class ProductAttributeInputDto {
  @IsString() @MinLength(1) @MaxLength(120) name: string;
  @IsString() @MaxLength(1000) value: string;
}

export class ProductCertificationInputDto {
  @IsString() @MinLength(1) @MaxLength(160) name: string;
  @IsOptional() @IsString() @MaxLength(160) issuedBy?: string;
  @IsOptional() @IsString() documentUrl?: string;
}

export class CreateProductDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(200)
  name: string;

  @ApiProperty() @IsString() @MinLength(10) @MaxLength(5000)
  description: string;

  @ApiPropertyOptional({ description: 'Artisan story fields displayed with the product' })
  @IsOptional() @IsObject()
  artisanStory?: Record<string, unknown>;

  @ApiPropertyOptional() @IsOptional() @IsString()
  categoryId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  brandId?: string;

  @ApiProperty({ description: 'Wholesale price as decimal string, e.g. "12.50"' })
  @IsString()
  wholesalePrice: string;

  @ApiProperty({ default: 'USD' })
  @IsString() @IsIn(['USD', 'EUR', 'GBP', 'ETB'])
  priceCurrency: string;

  @ApiProperty({ description: 'Minimum order quantity', minimum: 1 })
  @IsInt() @IsPositive()
  @Type(() => Number)
  moq: number;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  packagingInfo?: string;

  @ApiPropertyOptional({ description: 'Weight in grams' })
  @IsOptional() @IsInt() @Min(0)
  @Type(() => Number)
  weightGrams?: number;

  @ApiProperty({ description: 'Production lead time in days', default: 14 })
  @IsInt() @Min(0)
  @Type(() => Number)
  productionLeadDays: number;

  @ApiProperty({ default: 'Ethiopia' })
  @IsString() @MaxLength(80)
  countryOfOrigin: string;

  @ApiProperty({ description: 'Initial stock quantity' })
  @IsInt() @Min(0)
  @Type(() => Number)
  initialStock: number;

  @ApiPropertyOptional({ description: 'Retail price in major currency units' })
  @IsOptional() @IsString()
  retailPrice?: string;

  @ApiPropertyOptional({ description: 'Additional seller listing fields retained in existing artisanStory JSON' })
  @IsOptional() @IsObject()
  listingDetails?: Record<string, unknown>;

  @ApiPropertyOptional({ type: [ProductAttributeInputDto] })
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProductAttributeInputDto)
  attributes?: ProductAttributeInputDto[];

  @ApiPropertyOptional({ type: [ProductVariantInputDto] })
  @IsOptional() @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => ProductVariantInputDto)
  variants?: ProductVariantInputDto[];

  @ApiPropertyOptional({ type: [ProductCertificationInputDto] })
  @IsOptional() @IsArray() @ArrayMaxSize(30) @ValidateNested({ each: true }) @Type(() => ProductCertificationInputDto)
  certificationRecords?: ProductCertificationInputDto[];
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}
