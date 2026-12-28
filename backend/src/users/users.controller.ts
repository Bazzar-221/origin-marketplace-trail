import {
  Controller,
  Body,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  UploadedFile,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiConsumes,
  ApiBody,
  ApiResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UsersService, MeProfile, UpdateUserProfile, AddressInput } from './users.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import 'multer';
import { IsBoolean, IsObject, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UserRole } from '@prisma/client';

class UpdateMeDto implements UpdateUserProfile {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) displayName?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) businessName?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) country?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) region?: string;
  @IsOptional() @IsString() @MaxLength(255) websiteUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) @Matches(/^(?:[a-z0-9]+(?:-[a-z0-9]+)*)?$/i) slug?: string;
  @IsOptional() @IsString() @MaxLength(40) businessType?: string;
  @IsOptional() @IsObject() preferences?: Record<string, unknown>;
  @IsOptional() @IsObject() artisanDetails?: Record<string, unknown>;
}

class CreateAddressDto implements AddressInput {
  @IsOptional() @IsString() @MaxLength(80) label?: string;
  @IsString() @MinLength(2) @MaxLength(120) recipientName!: string;
  @IsString() @MinLength(3) @MaxLength(200) street!: string;
  @IsString() @MinLength(2) @MaxLength(100) city!: string;
  @IsOptional() @IsString() @MaxLength(100) region?: string;
  @IsOptional() @IsString() @MaxLength(30) postalCode?: string;
  @IsString() @MinLength(2) @MaxLength(80) country!: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

class UpdateAddressDto {
  @IsOptional() @IsString() @MaxLength(80) label?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) recipientName?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(200) street?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) city?: string;
  @IsOptional() @IsString() @MaxLength(100) region?: string;
  @IsOptional() @IsString() @MaxLength(30) postalCode?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) country?: string;
  @IsOptional() @IsString() @MaxLength(30) phone?: string;
  @IsOptional() @IsBoolean() isDefault?: boolean;
}

const AVATAR_FIELD = 'avatar';

@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: 'Return the authenticated user profile, including avatar URL.' })
  @ApiResponse({ status: 200, description: 'Authenticated user profile.' })
  async me(@CurrentUser() user: JwtPayload): Promise<MeProfile> {
    return this.usersService.getMe(user.sub);
  }

  @Patch('me')
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'Update the authenticated buyer or seller profile' })
  async updateMe(@CurrentUser() user: JwtPayload, @Body() dto: UpdateMeDto): Promise<MeProfile> {
    return this.usersService.updateMe(user.sub, dto);
  }

  @Get('me/addresses')
  @Roles(UserRole.BUYER)
  @ApiOperation({ summary: 'List authenticated buyer addresses' })
  listAddresses(@CurrentUser() user: JwtPayload) {
    return this.usersService.listAddresses(user.sub);
  }

  @Post('me/addresses')
  @Roles(UserRole.BUYER)
  @ApiOperation({ summary: 'Create a buyer shipping address' })
  createAddress(@CurrentUser() user: JwtPayload, @Body() dto: CreateAddressDto) {
    return this.usersService.createAddress(user.sub, dto);
  }

  @Patch('me/addresses/:id')
  @Roles(UserRole.BUYER)
  @ApiOperation({ summary: 'Update an owned buyer address' })
  updateAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: UpdateAddressDto) {
    return this.usersService.updateAddress(user.sub, id, dto);
  }

  @Delete('me/addresses/:id')
  @Roles(UserRole.BUYER)
  @ApiOperation({ summary: 'Archive an owned buyer address' })
  archiveAddress(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.usersService.archiveAddress(user.sub, id);
  }

  @Post('me/avatar')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Upload or replace the authenticated user profile image.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        [AVATAR_FIELD]: {
          type: 'string',
          format: 'binary',
          description: 'JPEG, PNG or WebP image (max 5 MB).',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Avatar uploaded successfully.' })
  @UseInterceptors(FileInterceptor(AVATAR_FIELD, {
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_request, file, callback) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype.toLowerCase())) {
        callback(new BadRequestException('Only JPEG, PNG and WebP images are allowed.'), false);
        return;
      }
      callback(null, true);
    },
  }))
  async uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No image file provided.');
    }
    return this.usersService.uploadAvatar(user.sub, file);
  }

  @Delete('me/avatar')
  @ApiOperation({ summary: 'Remove the authenticated user profile image.' })
  @ApiResponse({ status: 200, description: 'Avatar removed.' })
  async removeAvatar(@CurrentUser() user: JwtPayload) {
    return this.usersService.removeAvatar(user.sub);
  }
}
