import { Module } from '@nestjs/common';
import { CurrencyController } from './currency.controller';
import { CurrencyService } from './currency.service';
import { ExchangeRateProvider } from './exchange-rate.provider';

@Module({
  controllers: [CurrencyController],
  providers: [CurrencyService, ExchangeRateProvider],
  exports: [CurrencyService],
})
export class CurrencyModule {}
