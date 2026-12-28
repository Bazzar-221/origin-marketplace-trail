import { Controller, Get, Patch, Param, Body, Query, Post, UploadedFile, UseInterceptors, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength, IsEnum, IsArray, IsInt, Min } from 'class-validator';
import { SuppliersService } from './suppliers.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { DocumentType, UserRole } from '@prisma/client';

class UpdateSupplierDto {
  @IsOptional() @IsString() @MaxLength(500) biography?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) region?: string;
  @IsOptional() @IsString() websiteUrl?: string;
}

class UpdateSellerProfileDto {
  @IsOptional() @IsString() @MaxLength(200) businessName?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) region?: string;
  @IsOptional() @IsString() @MaxLength(500) websiteUrl?: string;
  @IsOptional() @IsString() @MaxLength(80) phone?: string;
  @IsOptional() @IsString() @MaxLength(200) storyTitle?: string;
  @IsOptional() @IsString() @MaxLength(5000) storyBody?: string;
  @IsOptional() @IsString() @MaxLength(500) craftingTechniques?: string;
  @IsOptional() @IsString() @MaxLength(500) materialsUsed?: string;
  @IsOptional() @IsString() @MaxLength(80) slug?: string;
}

class SellerDocumentDto { @IsEnum(DocumentType) documentType!: DocumentType; }

@ApiTags('Suppliers')
@ApiBearerAuth()
@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly suppliersService: SuppliersService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List verified active suppliers' })
  findAll(@Query('page') page = 1, @Query('limit') limit = 20, @Query('q') q?: string) {
    return this.suppliersService.findAll(Number(page), Number(limit), q);
  }

  @Get('me')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Get authenticated supplier profile' })
  getMe(@CurrentUser() user: JwtPayload) {
    return this.suppliersService.findByUserId(user.sub);
  }

  @Patch('me')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Update own supplier profile' })
  updateMe(@Body() dto: UpdateSupplierDto, @CurrentUser() user: JwtPayload) {
    const { biography, ...profile } = dto;
    return this.suppliersService.updateByUserId(user.sub, {
      ...profile,
      ...(biography !== undefined ? { description: biography } : {}),
    });
  }

  @Post('me/verification/submit')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Submit the seller or artisan profile for identity and business review' })
  submitVerification(@CurrentUser() user: JwtPayload) {
    return this.suppliersService.submitVerification(user.sub);
  }

  @Patch('me/profile')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Update full seller business profile fields' })
  updateProfile(@Body() dto: UpdateSellerProfileDto, @CurrentUser() user: JwtPayload) {
    return this.suppliersService.updateFullProfile(user.sub, dto);
  }

  @Get('me/verification/documents')
  @Roles(UserRole.SELLER)
  listVerificationDocuments(@CurrentUser() user: JwtPayload) {
    return this.suppliersService.listVerificationDocuments(user.sub);
  }
  @Post('me/verification/documents')
  @Roles(UserRole.SELLER)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiOperation({ summary: 'Upload a private seller, artisan, origin, or certification document' })
  uploadVerificationDocument(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SellerDocumentDto,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No verification document provided.');
    return this.suppliersService.uploadVerificationDocument(user.sub, dto.documentType, file);
  }

  @Get('me/verification/documents/:documentId/download')
  @Roles(UserRole.SELLER)
  getOwnVerificationDocumentDownloadUrl(@Param('documentId') id: string, @CurrentUser() user: JwtPayload) {
    return this.suppliersService.getOwnVerificationDocumentDownloadUrl(user.sub, id);
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get supplier public profile by ID' })
  findOne(@Param('id') id: string) {
    return this.suppliersService.findById(id);
  }

  @Get(':id/earnings')
  @Roles(UserRole.SELLER)
  @ApiOperation({ summary: 'Get supplier earnings summary' })
  getEarnings(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.suppliersService.getEarnings(id, user);
  }
}
