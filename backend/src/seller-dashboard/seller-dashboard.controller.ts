import {
  Controller, Get, Query, ParseIntPipe, DefaultValuePipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { SellerDashboardService } from './seller-dashboard.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';

@ApiTags('Seller Dashboard')
@ApiBearerAuth()
@Controller('seller/dashboard')
@Roles(UserRole.SELLER)
export class SellerDashboardController {
  constructor(private readonly service: SellerDashboardService) {}

  @Get('kpis')
  @ApiOperation({ summary: 'Get authenticated seller KPI counters and totals' })
  getKpis(@CurrentUser() user: JwtPayload) {
    return this.service.getKpis(user.sub);
  }

  @Get('analytics')
  @ApiOperation({ summary: 'Time-series sales/orders aggregations for the authenticated seller' })
  @ApiQuery({ name: 'period', enum: ['7d', '30d', '90d', '12m'], required: false })
  getAnalytics(
    @CurrentUser() user: JwtPayload,
    @Query('period') period: '7d' | '30d' | '90d' | '12m' = '30d',
  ) {
    return this.service.getAnalytics(user.sub, period);
  }

  @Get('orders')
  @ApiOperation({ summary: 'List seller-scoped orders (seller sees only their sub-orders)' })
  getOrders(
    @CurrentUser() user: JwtPayload,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
    @Query('status') status?: string,
  ) {
    return this.service.getOrders(user.sub, page, limit, status);
  }

  @Get('products/summary')
  @ApiOperation({ summary: 'Product counts grouped by status for the authenticated seller' })
  getProductSummary(@CurrentUser() user: JwtPayload) {
    return this.service.getProductSummary(user.sub);
  }

  @Get('customers')
  @ApiOperation({ summary: 'Distinct buyers who have ordered from this seller' })
  getCustomers(
    @CurrentUser() user: JwtPayload,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) {
    return this.service.getCustomers(user.sub, page, limit);
  }

  @Get('inventory/summary')
  @ApiOperation({ summary: 'Inventory summary: on-hand, reserved, low-stock counts' })
  getInventorySummary(@CurrentUser() user: JwtPayload) {
    return this.service.getInventorySummary(user.sub);
  }

  @Get('activity')
  @ApiOperation({ summary: 'Recent activity events for the authenticated seller' })
  getActivity(@CurrentUser() user: JwtPayload) {
    return this.service.getActivity(user.sub);
  }

  @Get('insights')
  @ApiOperation({ summary: '30-day performance insights for the authenticated seller' })
  getInsights(@CurrentUser() user: JwtPayload) {
    return this.service.getInsights(user.sub);
  }

  @Get('readiness')
  @ApiOperation({ summary: 'Business setup readiness checklist computed from real DB state' })
  getReadiness(@CurrentUser() user: JwtPayload) {
    return this.service.getReadiness(user.sub);
  }
}
