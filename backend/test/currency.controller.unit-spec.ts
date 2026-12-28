import { RequestMethod } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { CurrencyController } from '../src/currency/currency.controller';
import { CurrencyModule } from '../src/currency/currency.module';
import { CurrencyService } from '../src/currency/currency.service';

describe('Currency rates route registration', () => {
  const rate = {
    baseCurrency: 'USD', targetCurrency: 'ETB', exchangeRate: 161.3669,
    source: 'ExchangeRate-API', lastUpdated: '2026-12-26T00:00:01.000Z', stale: false,
  };
  const currencyService = { getRate: jest.fn().mockResolvedValue(rate) };

  it('registers GET /currency/rates in the currency module', () => {
    expect(Reflect.getMetadata(PATH_METADATA, CurrencyController)).toBe('currency');
    expect(Reflect.getMetadata(PATH_METADATA, CurrencyController.prototype.getRate)).toBe('rates');
    expect(Reflect.getMetadata(METHOD_METADATA, CurrencyController.prototype.getRate)).toBe(RequestMethod.GET);
    expect(Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, CurrencyModule)).toContain(CurrencyController);
  });

  it('passes requested currencies to the existing service and returns its actual result', async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [CurrencyController],
      providers: [{ provide: CurrencyService, useValue: currencyService }],
    }).compile();
    const controller = moduleRef.get(CurrencyController);

    await expect(controller.getRate('USD', 'ETB')).resolves.toEqual(rate);
    expect(currencyService.getRate).toHaveBeenCalledWith('USD', 'ETB');
    await moduleRef.close();
  });
});
