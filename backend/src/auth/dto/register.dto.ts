import {
  IsEmail, IsString, MinLength, MaxLength,
  IsEnum, IsOptional, IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class RegisterBuyerDto {
  @ApiProperty({ example: 'Abebe Kebede' })
  @IsString() @MinLength(2) @MaxLength(100)
  displayName: string;

  @ApiProperty({ example: 'buyer@example.com' })
  @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString() @MinLength(8) @MaxLength(72)
  password: string;

  @ApiProperty({ example: 'Ethiopia' })
  @IsString() @MinLength(2) @MaxLength(80)
  country: string;

  @ApiPropertyOptional({ example: '+251911000000' })
  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @ApiProperty({ enum: ['individual', 'business'], default: 'individual' })
  @IsIn(['individual', 'business'])
  buyerType: 'individual' | 'business';
}

export class RegisterSupplierDto {
  @ApiProperty({ example: 'Selam Crafts' })
  @IsString() @MinLength(2) @MaxLength(120)
  businessName: string;

  @ApiProperty({ example: 'supplier@example.com' })
  @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString() @MinLength(8) @MaxLength(72)
  password: string;

  @ApiProperty({ example: 'Ethiopia' })
  @IsString() @MinLength(2) @MaxLength(80)
  country: string;

  @ApiPropertyOptional()
  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @ApiProperty({ enum: ['brand', 'manufacturer', 'artisan', 'cooperative', 'enterprise'] })
  @IsIn(['brand', 'manufacturer', 'artisan', 'cooperative', 'enterprise'])
  businessType: string;
}
