import 'reflect-metadata';
import { NestFactory, Reflector } from '@nestjs/core';
import { ValidationPipe, Logger, VersioningType } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { AppConfig } from './config/configuration';
import { corsAllowedHeaders, corsMethods, corsOriginCallback, parseCorsOrigins } from './config/cors';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    // Disable built-in body parsing for webhook routes — handled by RawBodyMiddleware
    bodyParser: true,
    logger: ['error', 'warn', 'log', 'debug'],
  });

  const config = app.get(ConfigService<AppConfig>);
  const port = config.get('port', { infer: true }) ?? 3001;
  const apiPrefix = config.get('apiPrefix', { infer: true }) ?? 'api/v1';
  const origins = parseCorsOrigins(process.env.CORS_ORIGINS ?? (config.get('corsOrigins', { infer: true }) ?? []).join(','));
  const nodeEnv = config.get('nodeEnv', { infer: true });

  // --- Security middleware ---
  app.use(helmet({
    contentSecurityPolicy: nodeEnv === 'production' ? undefined : false,
  }));
  app.use(cookieParser());

  // --- CORS ---
  app.enableCors({
    origin: corsOriginCallback(origins),
    credentials: true,
    methods: corsMethods,
    allowedHeaders: corsAllowedHeaders,
    exposedHeaders: ['X-Correlation-ID'],
    optionsSuccessStatus: 204,
    preflightContinue: false,
    maxAge: 600,
  });

  // --- Global prefix ---
  app.setGlobalPrefix(apiPrefix);

  // --- Validation ---
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,         // Strip undeclared properties
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: false },
      disableErrorMessages: nodeEnv === 'production',
    }),
  );

  // --- Swagger (dev/staging only) ---
  if (nodeEnv !== 'production') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('ORIGIN Marketplace API')
      .setDescription(
        'B2B wholesale marketplace API for Ethiopian suppliers and international buyers. ' +
        'All monetary amounts are in minor currency units (e.g. cents for USD) unless noted.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .addTag('Auth', 'Registration, login, token management')
      .addTag('Products', 'Product catalogue and management')
      .addTag('Suppliers', 'Supplier profiles and verification')
      .addTag('Cart', 'Shopping cart management')
      .addTag('Orders', 'Order creation and tracking')
      .addTag('Payments', 'Checkout and payment verification')
      .addTag('Webhooks', 'Payment provider webhooks (internal)')
      .addTag('Admin', 'Administrative operations')
      .addTag('Health', 'Service health checks')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup(`${apiPrefix}/docs`, app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        tagsSorter: 'alpha',
        operationsSorter: 'alpha',
      },
    });
    Logger.log(`Swagger docs: http://localhost:${port}/${apiPrefix}/docs`, 'Bootstrap');
  }

  // --- Graceful shutdown ---
  app.enableShutdownHooks();

  await app.listen(port);
  Logger.log(`ORIGIN API running on port ${port} [${nodeEnv}]`, 'Bootstrap');
  Logger.log(`API prefix: /${apiPrefix}`, 'Bootstrap');
}

bootstrap().catch((err) => {
  Logger.error('Fatal startup error', err);
  process.exit(1);
});
