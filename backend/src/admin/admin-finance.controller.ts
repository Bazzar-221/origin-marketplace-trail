import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Permissions } from '../common/decorators/permissions.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { AdminFinanceService } from './admin-finance.service';
import {
  AdminListQueryDto,
  CreateCommissionRuleDto,
  PayoutDecisionDto,
  RefundDecisionDto,
  ToggleCommissionRuleDto,
} from './dto/admin-query.dto';

@ApiTags('Admin Finance')
@ApiBearerAuth()
@Controller('admin')
export class AdminFinanceController {
  constructor(private readonly finance: AdminFinanceService) {}

  @Get('payments')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'List all payments with status, provider, and currency filters' })
  listPayments(@Query() query: AdminListQueryDto) {
    return this.finance.listPayments(query);
  }

  @Get('payments/:id')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'Get payment details, events, and refund history' })
  getPaymentDetail(@Param('id') id: string) {
    return this.finance.getPaymentDetail(id);
  }

  @Get('payouts')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'List seller payouts with masked account references' })
  listPayouts(@Query() query: AdminListQueryDto) {
    return this.finance.listPayouts(query);
  }

  @Patch('payouts/:id/decision')
  @Permissions('payouts.manage')
  @ApiOperation({ summary: 'Approve, process, settle, fail, or cancel a seller payout (transactional + audited)' })
  decidePayout(@Param('id') id: string, @Body() dto: PayoutDecisionDto, @CurrentUser() user: JwtPayload) {
    return this.finance.decidePayout(id, dto, user.sub);
  }

  @Get('refunds')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'List refund requests' })
  listRefunds(@Query() query: AdminListQueryDto) {
    return this.finance.listRefunds(query);
  }

  @Patch('refunds/:id/decision')
  @Permissions('refunds.manage')
  @ApiOperation({ summary: 'Approve, reject, process, or settle a refund (transactional + audited)' })
  decideRefund(@Param('id') id: string, @Body() dto: RefundDecisionDto, @CurrentUser() user: JwtPayload) {
    return this.finance.decideRefund(id, dto, user.sub);
  }

  @Get('ledger')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'Inspect immutable seller and platform ledger entries' })
  listLedger(@Query() query: AdminListQueryDto) {
    return this.finance.listLedger(query);
  }

  @Get('commissions')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'List configured commission rules' })
  listCommissionRules() {
    return this.finance.listCommissionRules();
  }

  @Post('commissions')
  @Permissions('commissions.manage')
  @ApiOperation({ summary: 'Create a commission rule with audit log' })
  createCommissionRule(@Body() dto: CreateCommissionRuleDto, @CurrentUser() user: JwtPayload) {
    return this.finance.createCommissionRule(dto, user.sub);
  }

  @Patch('commissions/:id')
  @Permissions('commissions.manage')
  @ApiOperation({ summary: 'Enable or disable a commission rule with audit log' })
  toggleCommissionRule(@Param('id') id: string, @Body() dto: ToggleCommissionRuleDto, @CurrentUser() user: JwtPayload) {
    return this.finance.toggleCommissionRule(id, dto.isActive, user.sub);
  }

  @Get('reconciliation')
  @Permissions('finance.read')
  @ApiOperation({ summary: 'Compare payments, seller orders, refunds, payouts, and ledger entries' })
  reconciliation() {
    return this.finance.reconciliation();
  }
}
