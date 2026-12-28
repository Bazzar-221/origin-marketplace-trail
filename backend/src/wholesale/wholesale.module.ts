import { Module } from '@nestjs/common';
import { WholesaleController } from './wholesale.controller';
import { WholesaleService } from './wholesale.service';
import { EmailModule } from '../email/email.module';

@Module({ imports: [EmailModule], controllers: [WholesaleController], providers: [WholesaleService] })
export class WholesaleModule {}
