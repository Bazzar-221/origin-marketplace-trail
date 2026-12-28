import { BadRequestException, Body, Controller, Get, Post, UploadedFile, UseInterceptors, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsDateString, IsEnum, IsInt, IsOptional, IsString, Matches, MaxLength, Min, ValidateNested } from 'class-validator';
import { DocumentType, UserRole } from '@prisma/client';
import { WholesaleService } from './wholesale.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

class WholesaleRequestItemDto {
  @IsString() productId!: string;
  @IsInt() @Min(1) targetQuantity!: number;
  @IsOptional() @IsString() @Matches(/^\d{1,24}$/) targetPriceMinorUnits?: string;
  @IsOptional() @IsString() @MaxLength(3) targetCurrency?: string;
  @IsOptional() @IsString() @MaxLength(1000) notes?: string;
}

class SubmitWholesaleRequestDto {
  @IsOptional() @IsString() @MaxLength(200) title?: string;
  @IsOptional() @IsString() @MaxLength(4000) notes?: string;
  @IsOptional() @IsString() @MaxLength(80) deliveryCountry?: string;
  @IsOptional() @IsString() @MaxLength(500) deliveryAddress?: string;
  @IsOptional() @IsDateString() deliveryDeadline?: string;
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => WholesaleRequestItemDto)
  items!: WholesaleRequestItemDto[];
}

class BusinessDocumentDto { @IsEnum(DocumentType) documentType!: DocumentType; }

@ApiTags('Wholesale')
@ApiBearerAuth()
@Controller('wholesale')
@Roles(UserRole.BUYER)
export class WholesaleController {
  constructor(private readonly wholesale: WholesaleService) {}

  @Get('requests')
  @ApiOperation({ summary: 'List the authenticated wholesale buyer’s requests' })
  list(@CurrentUser() user: JwtPayload) { return this.wholesale.listMyRequests(user.sub); }

  @Post('requests')
  @ApiOperation({ summary: 'Submit a formal wholesale request; verified email and business profile required' })
  submit(@CurrentUser() user: JwtPayload, @Body() input: SubmitWholesaleRequestDto) {
    return this.wholesale.submitRequest(user.sub, input);
  }

  @Get('business/documents')
  @ApiOperation({ summary: 'List own wholesale business verification documents' })
  listBusinessDocuments(@CurrentUser() user: JwtPayload) { return this.wholesale.listBusinessDocuments(user.sub); }

  @Post('business/documents')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload a private business verification document' })
  uploadBusinessDocument(@CurrentUser() user: JwtPayload, @Body() dto: BusinessDocumentDto, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No business verification document provided.');
    return this.wholesale.uploadBusinessDocument(user.sub, dto.documentType, file);
  }

  @Get('business/documents/:documentId/download')
  @ApiOperation({ summary: 'Create a short-lived download URL for an owned business document' })
  getOwnBusinessDocumentDownloadUrl(@CurrentUser() user: JwtPayload, @Param('documentId') id: string) {
    return this.wholesale.getOwnBusinessDocumentDownloadUrl(user.sub, id);
  }
}
