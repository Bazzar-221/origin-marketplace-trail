import {
  IsString, MinLength, MaxLength, IsNumber, Min, IsOptional,
  IsInt, IsPositive, IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class CreateProductDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(200)
  name: string;

  @ApiProperty() @IsString() @MinLength(10) @MaxLength(5000)
  description: string;

  @ApiPropertyOptional() @IsOptional() @IsString()
  categoryId?: string;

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
}
