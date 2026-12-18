import { IsOptional, IsString, IsInt, Min, IsIn, IsArray } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryProductsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() q?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() supplierId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() origin?: string;

  @ApiPropertyOptional({ description: 'Max wholesale price in major units, e.g. 100' })
  @IsOptional() @Type(() => Number) maxPrice?: number;

  @ApiPropertyOptional({ description: 'Max MOQ' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) maxMoq?: number;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) limit: number = 20;

  @ApiPropertyOptional({ enum: ['createdAt', 'price', 'name'] })
  @IsOptional() @IsIn(['createdAt', 'price', 'name']) sortBy: string = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'] })
  @IsOptional() @IsIn(['asc', 'desc']) sortDir: 'asc' | 'desc' = 'desc';
}
