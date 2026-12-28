import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminFinanceController } from './admin-finance.controller';
import { AdminOperationsController } from './admin-operations.controller';
import { AdminService } from './admin.service';
import { AdminAnalyticsService } from './admin-analytics.service';
import { AdminFinanceService } from './admin-finance.service';
import { AdminOperationsService } from './admin-operations.service';
import { ProductsModule } from '../products/products.module';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [ProductsModule, EmailModule],
  controllers: [AdminController, AdminFinanceController, AdminOperationsController],
  providers: [AdminService, AdminAnalyticsService, AdminFinanceService, AdminOperationsService],
})
export class AdminModule {}
