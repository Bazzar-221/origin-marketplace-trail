import { IsEmail, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';

export class LoginDto {
  @ApiProperty({ example: 'buyer@example.com' })
  @IsEmail()
  @Transform(({ value }: { value: string }) => value?.toLowerCase().trim())
  email: string;

  @ApiProperty()
  @IsString() @MinLength(1)
  password: string;

  @ApiProperty({ required: false, description: 'Required for administrator accounts' })
  @IsOptional() @IsString() @Matches(/^\d{6}$/)
  mfaCode?: string;
}
