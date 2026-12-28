/**
 * Chapa webhook handler.
 *
 * Security requirements (all mandatory):
 *   1. Signature verified against the RAW request body bytes — not re-serialised JSON.
 *   2. Constant-time comparison to prevent timing attacks.
 *   3. Idempotency check in PaymentsService prevents duplicate processing.
 *   4. Payment status is independently verified with Chapa API after webhook receipt.
 *   5. Returns 200 immediately — heavy processing is queued or awaited internally.
 */
import {
  Controller, Post, Headers, HttpCode, HttpStatus,
  UnauthorizedException, Logger, BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiExcludeEndpoint } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { Public } from '../../common/decorators/public.decorator';
import { RawBody } from '../../common/decorators/raw-body.decorator';
import { verifyHmacSha256 } from '../../common/utilities/crypto';
import { PaymentsService } from '../payments.service';
import { AppConfig } from '../../config/configuration';

@ApiTags('Webhooks')
@Controller('webhooks')
export class ChapaWebhookController {
  private readonly logger = new Logger(ChapaWebhookController.name);

  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly config: ConfigService<AppConfig>,
  ) {}

  @Public()
  @Post('chapa')
  @HttpCode(HttpStatus.OK)
  @ApiExcludeEndpoint()
  async handleChapaWebhook(
    @RawBody() rawBody: Buffer,
    @Headers() headers: Record<string, string>,
  ) {
    const chapaConfig = this.config.get('chapa', { infer: true })!;
    const signature = headers['x-chapa-signature'];
    if (!signature || !chapaConfig.webhookSecret ||
      !verifyHmacSha256(rawBody, chapaConfig.webhookSecret, signature)) {
      this.logger.warn('Chapa webhook signature verification failed');
      throw new UnauthorizedException('Webhook signature invalid.');
    }

    let eventData: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(rawBody.toString('utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Webhook JSON must be an object.');
      }
      eventData = parsed as Record<string, unknown>;
    } catch {
      throw new BadRequestException('Webhook body is not valid JSON.');
    }

    await this.paymentsService.processWebhookEvent(rawBody, 'CHAPA', eventData);

    return { received: true };
  }
}
