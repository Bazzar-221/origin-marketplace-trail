import {
  IsEmail, IsString, MinLength, MaxLength,
  IsEnum, IsOptional, IsIn, IsArray, ArrayMaxSize, IsDateString,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class RegisterBuyerDto {
  @ApiProperty({ example: 'Abebe Kebede' })
  @IsString() @MinLength(2) @MaxLength(100)
  displayName!: string;

  @ApiProperty({ example: 'buyer@example.com' })
  @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString() @MinLength(8) @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Ethiopia' })
  @IsString() @MinLength(2) @MaxLength(80)
  country!: string;

  @ApiPropertyOptional({ example: '+251911000000' })
  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @ApiProperty({ enum: ['individual', 'business'], default: 'individual' })
  @IsIn(['individual', 'business'])
  buyerType!: 'individual' | 'business';
}

export class RegisterSupplierDto {
  @ApiProperty({ example: 'Selam Crafts' })
  @IsString() @MinLength(2) @MaxLength(120)
  businessName!: string;

  @ApiProperty({ example: 'supplier@example.com' })
  @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email!: string;

  @ApiProperty({ minLength: 8 })
  @IsString() @MinLength(8) @MaxLength(72)
  password!: string;

  @ApiProperty({ example: 'Ethiopia' })
  @IsString() @MinLength(2) @MaxLength(80)
  country!: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @ApiProperty({ enum: ['brand', 'manufacturer', 'artisan', 'cooperative', 'enterprise'] })
  @IsIn(['brand', 'manufacturer', 'artisan', 'cooperative', 'enterprise'])
  businessType!: string;
}

export class RegisterWholesaleDto {
  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100)
  displayName!: string;

  @ApiProperty() @IsString() @MinLength(2) @MaxLength(120)
  businessName!: string;

  @ApiProperty() @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email!: string;

  @ApiProperty() @IsString() @MinLength(8) @MaxLength(72)
  password!: string;

  @ApiProperty() @IsString() @MinLength(2) @MaxLength(80)
  country!: string;

  @ApiProperty() @IsString() @MaxLength(30)
  phone!: string;

  @ApiProperty({ enum: ['retailer', 'wholesaler', 'distributor', 'importer', 'exporter', 'manufacturer', 'online-store', 'boutique', 'other'] })
  @IsIn(['retailer', 'wholesaler', 'distributor', 'importer', 'exporter', 'manufacturer', 'online-store', 'boutique', 'other'])
  businessType!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100)
  registrationNumber?: string;

  @ApiProperty() @IsString() @MinLength(3) @MaxLength(200)
  streetAddress!: string;

  @ApiProperty() @IsString() @MinLength(2) @MaxLength(100)
  city!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100)
  region?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(30)
  postalCode?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(255)
  website?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(50) @IsString({ each: true })
  productCategories!: string[];

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100)
  expectedVolume?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500)
  targetCountries?: string;

  @ApiProperty() @IsDateString()
  termsAcceptedAt!: string;

  @ApiProperty() @IsDateString()
  privacyAcceptedAt!: string;
}
