import { Controller, Get, Patch, Param, Body, Query } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { AdminService } from './admin.service';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

class ApproveProductDto {
  @IsBoolean() approve: boolean;
  @IsOptional() @IsString() reason?: string;
}

class UpdateAccountStatusDto {
  @IsString() status: string;
  @IsOptional() @IsString() reason?: string;
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('users')
  @ApiOperation({ summary: '[Admin] List all users' })
  listUsers(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.adminService.listUsers(Number(page), Number(limit));
  }

  @Get('orders')
  @ApiOperation({ summary: '[Admin] List all orders' })
  listOrders(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.adminService.listOrders(Number(page), Number(limit));
  }

  @Get('payments')
  @ApiOperation({ summary: '[Admin] List all payments' })
  listPayments(@Query('page') page = 1, @Query('limit') limit = 20) {
    return this.adminService.listPayments(Number(page), Number(limit));
  }

  @Get('products/pending')
  @ApiOperation({ summary: '[Admin] List products pending approval' })
  pendingProducts() {
    return this.adminService.getPendingProducts();
  }

  @Patch('products/:id/approve')
  @ApiOperation({ summary: '[Admin] Approve or reject a product' })
  approveProduct(
    @Param('id') id: string,
    @Body() dto: ApproveProductDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.approveProduct(id, dto.approve, user.sub, dto.reason);
  }

  @Get('suppliers/pending')
  @ApiOperation({ summary: '[Admin] List suppliers pending verification' })
  pendingSuppliers() {
    return this.adminService.getPendingSuppliers();
  }

  @Patch('suppliers/:id/verify')
  @ApiOperation({ summary: '[Admin] Approve or reject supplier verification' })
  verifySupplier(
    @Param('id') id: string,
    @Body() dto: ApproveProductDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.verifySupplier(id, dto.approve, user.sub, dto.reason);
  }

  @Patch('users/:id/status')
  @ApiOperation({ summary: '[Admin] Update user account status' })
  updateUserStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAccountStatusDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.updateUserStatus(id, dto.status, user.sub);
  }
}
