import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrencyService } from './currency.service';

@ApiTags('Currency')
@Controller('currency')
export class CurrencyController {
  constructor(private readonly currencyService: CurrencyService) {}

  @Get('rates')
  @Public()
  @ApiOperation({ summary: 'Read the public USD to ETB display rate' })
  getRate(
    @Query('base') base = 'USD',
    @Query('target') target = 'ETB',
  ) {
    return this.currencyService.getRate(base, target);
  }
}
