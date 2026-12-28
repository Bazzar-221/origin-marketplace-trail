import { BadRequestException, Controller, Post, Get, Param, Body, Query, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  IsString, IsNotEmpty, IsOptional, IsIn, IsUUID,
} from 'class-validator';
import { PaymentsService } from './payments.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';

class CheckoutDto {
  @IsString() @IsNotEmpty() orderId: string;
  @IsIn(['chapa', 'telebirr']) provider: string;
  @IsOptional() @IsString() returnUrl?: string;
  @IsOptional() @IsString() paymentMethod?: string;
  @IsOptional() @IsUUID() idempotencyKey?: string;
}

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('checkout')
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'Initialise hosted payment checkout for an order' })
  async checkout(@Body() dto: CheckoutDto, @CurrentUser() user: JwtPayload) {
    // Idempotency key: stable per buyer+order+provider combination
    const idempotencyKey = dto.idempotencyKey ?? `checkout-${user.sub}-${dto.orderId}-${dto.provider}`;
    return this.paymentsService.initCheckout(
      dto.orderId,
      dto.provider,
      user.email,
      user.email, // Name lookup should come from buyer profile — simplified here
      dto.returnUrl ?? '',
      idempotencyKey,
      user,
      dto.paymentMethod,
    );
  }

  @Get('methods')
  @Roles(UserRole.BUYER, UserRole.SELLER)
  @ApiOperation({ summary: 'List Chapa payment methods enabled for a country and currency' })
  listChapaMethods(
    @Query('countryCode') countryCode: string,
    @Query('currency') currency: string,
    @Query('amount') amount?: string,
    @Query('shippingCountry') shippingCountry?: string,
  ) {
    const amountMinorUnits = amount === undefined ? undefined : Number(amount);
    if (amountMinorUnits !== undefined && (!Number.isSafeInteger(amountMinorUnits) || amountMinorUnits < 0)) {
      throw new BadRequestException('Payment amount must be a non-negative integer in minor units.');
    }
    return this.paymentsService.getAvailableChapaPaymentMethods(
      countryCode ?? '', currency ?? '', amountMinorUnits, shippingCountry,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment record by ID' })
  findOne(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.paymentsService.getPaymentForUser(id, user);
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.BUYER, UserRole.SELLER, UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Server-side payment verification (never trusts redirect params)' })
  verify(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.paymentsService.verifyPaymentForUser(id, user);
  }
}
