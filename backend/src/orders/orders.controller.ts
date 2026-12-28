import {
  Controller, Post, Get, Patch, Param, Body, Query, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsOptional, IsIn } from 'class-validator';
import { OrdersService } from './orders.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

class CreateOrderDto {
  @IsOptional() @IsString() addressId?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsIn(['USD', 'ETB']) currency?: string;
  @IsOptional() @IsString() quoteToken?: string;
}

class CheckoutQuoteDto {
  @IsIn(['USD', 'ETB']) currency: string;
  @IsOptional() @IsString() addressId?: string;
}

class CancelOrderDto {
  @IsOptional() @IsString() reason?: string;
}

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('quote')
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'Create a server-validated checkout quote' })
  quote(@Query() dto: CheckoutQuoteDto, @CurrentUser() user: JwtPayload) {
    return this.ordersService.createCheckoutQuote(user, dto.currency, dto.addressId);
  }

  @Post()
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'Create order from cart' })
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: JwtPayload) {
    return this.ordersService.createFromCart(user, dto.addressId, dto.currency ?? 'USD', dto.quoteToken);
  }

  @Get()
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'List authenticated buyer orders' })
  findMyOrders(
    @CurrentUser() user: JwtPayload,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.ordersService.findMyOrders(user, Number(page), Number(limit));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get order detail (buyer sees own orders, supplier sees their sub-orders)' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.ordersService.findOne(id, user);
  }

  @Patch(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.BUYER, UserRole.SELLER, UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Cancel order (only while in eligible status)' })
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelOrderDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ordersService.cancel(id, user, dto.reason);
  }
}
