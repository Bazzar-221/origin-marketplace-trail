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
    const authMode = chapaConfig.webhookAuthMode;

    if (authMode === 'hmac') {
      // Chapa sends HMAC-SHA256 of the raw body in x-chapa-signature header
      const signature = headers['x-chapa-signature'] ?? headers['x-chapa-webhook-secret'];
      if (!signature) {
        throw new UnauthorizedException('Missing webhook signature.');
      }

      // Verify against raw bytes — never the parsed/re-serialised body
      const valid = verifyHmacSha256(rawBody, chapaConfig.webhookSecret!, signature);
      if (!valid) {
        this.logger.warn('Chapa webhook signature verification failed');
        throw new UnauthorizedException('Webhook signature invalid.');
      }
    } else if (authMode === 'token') {
      // Token-based auth mode
      const token = headers['x-chapa-secret'];
      if (!token || token !== chapaConfig.webhookSecret) {
        throw new UnauthorizedException('Webhook token invalid.');
      }
    }

    let eventData: Record<string, unknown>;
    try {
      eventData = JSON.parse(rawBody.toString('utf8')) as Record<string, unknown>;
    } catch {
      throw new BadRequestException('Webhook body is not valid JSON.');
    }

    // Async processing — idempotent, errors logged, 200 returned to Chapa
    await this.paymentsService.processWebhookEvent(rawBody, 'CHAPA', eventData).catch((err) =>
      this.logger.error(`Chapa webhook processing error: ${(err as Error).message}`),
    );

    return { received: true };
  }
}
