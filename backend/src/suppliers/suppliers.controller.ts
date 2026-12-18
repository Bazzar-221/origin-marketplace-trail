import { Controller, Get, Patch, Param, Body, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';
import { SuppliersService } from './suppliers.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

class UpdateSupplierDto {
  @IsOptional() @IsString() @MaxLength(500) biography?: string;
  @IsOptional() @IsString() @MaxLength(80) city?: string;
  @IsOptional() @IsString() @MaxLength(80) region?: string;
  @IsOptional() @IsString() websiteUrl?: string;
}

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
    return this.suppliersService.updateByUserId(user.sub, dto);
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
