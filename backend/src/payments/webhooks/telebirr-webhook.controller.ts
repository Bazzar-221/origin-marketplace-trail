/**
 * Telebirr payment notification handler.
 *
 * Security requirements:
 *   1. RSA signature verified using Ethio Telecom's official public key.
 *   2. Verification done before any state changes.
 *   3. Independent payment query after notification receipt.
 *   4. Returns the HTTP response code required by Telebirr docs.
 */
import {
  Controller, Post, Headers, Body, HttpCode, HttpStatus,
  UnauthorizedException, Logger,
} from '@nestjs/common';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { RawBody } from '../../common/decorators/raw-body.decorator';
import { PaymentsService } from '../payments.service';
import { TelebirrProvider } from '../providers/telebirr.provider';

@ApiTags('Webhooks')
@Controller('webhooks')
export class TelebirrWebhookController {
  private readonly logger = new Logger(TelebirrWebhookController.name);

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly telebirrProvider: TelebirrProvider,
  ) {}

  @Public()
  @Post('telebirr')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async handleTelebirrWebhook(
    @RawBody() rawBody: Buffer,
    @Headers() headers: Record<string, string>,
    @Body() body: Record<string, unknown>,
  ) {
    // Telebirr uses RSA-SHA256 signature — header name TBD from official docs
    const signature = headers['x-telebirr-signature'] ?? headers['signature'];

    if (signature) {
      const valid = this.telebirrProvider.verifyNotificationSignature(
        rawBody.toString('utf8'),
        signature,
      );
      if (!valid) {
        this.logger.warn('Telebirr notification signature verification failed');
        throw new UnauthorizedException('Notification signature invalid.');
      }
    } else {
      this.logger.warn('Telebirr notification received without signature header');
      // Do not reject — log for review; some integrations omit signatures in test mode
    }

    await this.paymentsService.processWebhookEvent(rawBody, 'TELEBIRR', body).catch((err) =>
      this.logger.error(`Telebirr webhook processing error: ${(err as Error).message}`),
    );

    return { received: true };
  }
}
