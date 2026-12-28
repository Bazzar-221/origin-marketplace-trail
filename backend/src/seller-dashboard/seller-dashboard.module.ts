import { Module } from '@nestjs/common';
import { SellerDashboardController } from './seller-dashboard.controller';
import { SellerDashboardService } from './seller-dashboard.service';
import { DatabaseModule } from '../database/database.module';
import { VerificationModule } from '../common/verification/verification.module';

@Module({
  imports: [DatabaseModule, VerificationModule],
  controllers: [SellerDashboardController],
  providers: [SellerDashboardService],
  exports: [SellerDashboardService],
})
export class SellerDashboardModule {}
