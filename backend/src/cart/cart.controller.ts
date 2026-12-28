import { Controller, Get, Post, Patch, Delete, Param, Body } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsInt, Min, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { CartService } from './cart.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

class AddCartItemDto {
  @IsString() @IsNotEmpty() productId: string;
  @IsOptional() @IsString() variantId?: string;
  @IsInt() @Min(1) @Type(() => Number) quantity: number;
}

class UpdateCartItemDto {
  @IsInt() @Min(0) @Type(() => Number) quantity: number;
}

@ApiTags('Cart')
@ApiBearerAuth()
@Roles(UserRole.BUYER, UserRole.SELLER)
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated buyer cart' })
  getCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.getOrCreateCart(user);
  }

  @Post('items')
  @ApiOperation({ summary: 'Add item to cart' })
  addItem(@Body() dto: AddCartItemDto, @CurrentUser() user: JwtPayload) {
    return this.cartService.addItem(user, dto.productId, dto.quantity, dto.variantId);
  }

  @Patch('items/:id')
  @ApiOperation({ summary: 'Update cart item quantity (0 = remove)' })
  updateItem(
    @Param('id') id: string,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.cartService.updateItem(user, id, dto.quantity);
  }

  @Delete('items/:id')
  @ApiOperation({ summary: 'Remove item from cart' })
  removeItem(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.cartService.removeItem(user, id);
  }
}
