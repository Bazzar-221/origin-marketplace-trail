import { Controller, Post, Get, Param, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import {
  IsString, IsNotEmpty, IsOptional, IsIn, IsUrl,
} from 'class-validator';
import { PaymentsService } from './payments.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { UserRole } from '@prisma/client';
import { v4 as uuidv4 } from 'uuid';

class CheckoutDto {
  @IsString() @IsNotEmpty() orderId: string;
  @IsIn(['chapa', 'telebirr']) provider: string;
  @IsOptional() @IsString() returnUrl?: string;
}

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('checkout')
  @Roles(UserRole.BUYER)
  @ApiOperation({ summary: 'Initialise hosted payment checkout for an order' })
  async checkout(@Body() dto: CheckoutDto, @CurrentUser() user: JwtPayload) {
    // Idempotency key: stable per buyer+order+provider combination
    const idempotencyKey = `checkout-${user.sub}-${dto.orderId}-${dto.provider}`;
    return this.paymentsService.initCheckout(
      dto.orderId,
      dto.provider,
      user.email,
      user.email, // Name lookup should come from buyer profile — simplified here
      dto.returnUrl ?? '',
      idempotencyKey,
    );
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment record by ID' })
  findOne(@Param('id') id: string) {
    return this.paymentsService['prisma'].payment.findUniqueOrThrow({ where: { id } });
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.BUYER, UserRole.SELLER, UserRole.SUPER_ADMIN, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Server-side payment verification (never trusts redirect params)' })
  verify(@Param('id') id: string) {
    return this.paymentsService.verifyPayment(id);
  }
}
