import { Module } from '@nestjs/common';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { ChapaWebhookController } from './webhooks/chapa-webhook.controller';
import { TelebirrWebhookController } from './webhooks/telebirr-webhook.controller';
import { ChapaProvider } from './providers/chapa.provider';
import { TelebirrProvider } from './providers/telebirr.provider';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [OrdersModule],
  controllers: [PaymentsController, ChapaWebhookController, TelebirrWebhookController],
  providers: [PaymentsService, ChapaProvider, TelebirrProvider],
  exports: [PaymentsService],
})
export class PaymentsModule {}
