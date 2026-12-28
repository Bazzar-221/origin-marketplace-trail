import Joi from 'joi';
import type { ConfigService } from '@nestjs/config';

export const configValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'staging', 'production').default('development'),
  PORT: Joi.number().default(3001),
  API_PREFIX: Joi.string().default('api/v1'),
  FRONTEND_URL: Joi.string().uri().required(),
  CHAPA_RETURN_URL: Joi.string().uri({ scheme: ['https'] }).allow('').optional(),

  DATABASE_URL: Joi.string().required(),
  DATABASE_POOL_MAX: Joi.number().default(10),

  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default(''),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  ADMIN_MFA_ENABLED: Joi.boolean().when('NODE_ENV', {
    is: 'production',
    then: Joi.boolean().valid(true).default(true).messages({
      'any.only': 'ADMIN_MFA_ENABLED must be true in production. Administrator MFA cannot be disabled in production.',
    }),
    otherwise: Joi.boolean().default(true),
  }),
  ADMIN_MFA_ENCRYPTION_KEY: Joi.string().min(32).optional(),
  ADMIN_MFA_BOOTSTRAP_TOKEN: Joi.string().min(32).optional(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  CORS_ORIGINS: Joi.string().required(),

  S3_ENDPOINT: Joi.string().uri().required(),
  S3_REGION: Joi.string().required(),
  S3_BUCKET: Joi.string().required(),
  S3_ACCESS_KEY_ID: Joi.string().required(),
  S3_SECRET_ACCESS_KEY: Joi.string().required(),
  S3_PUBLIC_BASE_URL: Joi.string().uri().required(),

  EMAIL_PROVIDER: Joi.string().valid('smtp', 'resend').optional(),
  MAIL_HOST: Joi.string().hostname().optional(),
  MAIL_PORT: Joi.number().integer().min(1).max(65535).optional(),
  MAIL_USER: Joi.string().optional(),
  MAIL_PASSWORD: Joi.string().optional(),
  MAIL_FROM_NAME: Joi.string().max(120).optional(),
  MAIL_FROM_EMAIL: Joi.string().trim().when('NODE_ENV', {
    is: 'development',
    then: Joi.string().email({ tlds: { allow: false } }).optional(),
    otherwise: Joi.string().email().optional(),
  }),
  // Legacy production Resend variables remain supported during provider migration.
  RESEND_API_KEY: Joi.string().optional(),
  EMAIL_FROM: Joi.string().email().optional(),

  CHAPA_SECRET_KEY: Joi.string().required(),
  CHAPA_PUBLIC_KEY: Joi.string().required(),
  CHAPA_WEBHOOK_SECRET: Joi.string().required(),
  CHAPA_WEBHOOK_AUTH_MODE: Joi.string().valid('hmac').default('hmac'),
  CHAPA_BASE_URL: Joi.string().uri().default('https://api.chapa.global/v2'),
  CHAPA_ENABLED: Joi.boolean().default(false),

  FX_PROVIDER: Joi.string().valid('exchangerate-api').default('exchangerate-api'),
  FX_API_URL: Joi.string().uri({ scheme: ['https'] }).required(),
  FX_API_KEY: Joi.string().trim().min(1).required(),
  FX_BASE_CURRENCY: Joi.string().valid('USD').default('USD'),
  FX_SUPPORTED_CURRENCIES: Joi.string().default('USD,ETB'),
  FX_CACHE_TTL_HOURS: Joi.number().integer().min(1).max(168).default(12),

  TELEBIRR_APP_ID: Joi.string().allow('').default(''),
  TELEBIRR_APP_SECRET: Joi.string().allow('').default(''),
  TELEBIRR_PRIVATE_KEY: Joi.string().allow('').default(''),
  TELEBIRR_PUBLIC_KEY: Joi.string().allow('').default(''),
  TELEBIRR_SHORT_CODE: Joi.string().allow('').default(''),
  TELEBIRR_NOTIFY_URL: Joi.string().allow('').default(''),
  TELEBIRR_ENABLED: Joi.boolean().default(false),

  DEFAULT_COMMISSION_BPS: Joi.number().integer().min(0).max(10000).default(1500),

  PAYOUTS_ENABLED: Joi.boolean().default(false),
  REAL_PAYMENTS_ENABLED: Joi.boolean().default(false),

  RATE_LIMIT_TTL_MS: Joi.number().default(60000),
  RATE_LIMIT_MAX: Joi.number().default(100),
  AUTH_RATE_LIMIT_MAX: Joi.number().default(10),
});

export function configuration() {
  const isProduction = process.env.NODE_ENV === 'production';
  const rawAdminMfaEnabled = process.env.ADMIN_MFA_ENABLED?.trim().toLowerCase();
  if (isProduction && rawAdminMfaEnabled === 'false') {
    throw new Error('Invalid configuration: ADMIN_MFA_ENABLED cannot be false in production.');
  }

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: parseInt(process.env.PORT ?? '3001', 10),
    apiPrefix: process.env.API_PREFIX ?? 'api/v1',
    frontendUrl: process.env.FRONTEND_URL,
    corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()),
    db: {
      url: process.env.DATABASE_URL,
      poolMax: parseInt(process.env.DATABASE_POOL_MAX ?? '10', 10),
    },
    redis: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
      password: process.env.REDIS_PASSWORD ?? '',
    },
    jwt: {
      accessSecret: process.env.JWT_ACCESS_SECRET,
      refreshSecret: process.env.JWT_REFRESH_SECRET,
      accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
      refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? '7d',
    },
    security: {
      adminMfaEnabled: isProduction ? true : rawAdminMfaEnabled !== 'false',
      adminMfaEncryptionKey: process.env.ADMIN_MFA_ENCRYPTION_KEY ?? process.env.JWT_REFRESH_SECRET,
      adminMfaBootstrapToken: process.env.ADMIN_MFA_BOOTSTRAP_TOKEN,
    },
    s3: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION,
      bucket: process.env.S3_BUCKET,
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL,
    },
    email: {
      provider: process.env.EMAIL_PROVIDER as 'smtp' | 'resend' | undefined,
      fromName: process.env.MAIL_FROM_NAME ?? 'ORIGIN Marketplace',
      fromEmail: process.env.MAIL_FROM_EMAIL ?? process.env.EMAIL_FROM,
      smtp: {
        host: process.env.MAIL_HOST,
        port: process.env.MAIL_PORT ? parseInt(process.env.MAIL_PORT, 10) : undefined,
        user: process.env.MAIL_USER,
        password: process.env.MAIL_PASSWORD,
      },
      resendApiKey: process.env.RESEND_API_KEY,
    },
    chapa: {
      secretKey: process.env.CHAPA_SECRET_KEY,
      publicKey: process.env.CHAPA_PUBLIC_KEY,
      webhookSecret: process.env.CHAPA_WEBHOOK_SECRET,
      webhookAuthMode: process.env.CHAPA_WEBHOOK_AUTH_MODE ?? 'hmac',
      returnUrl: process.env.CHAPA_RETURN_URL || undefined,
      baseUrl: process.env.CHAPA_BASE_URL ?? 'https://api.chapa.global/v2',
      enabled: process.env.CHAPA_ENABLED === 'true',
    },
    fx: {
      provider: process.env.FX_PROVIDER ?? 'exchangerate-api',
      apiUrl: process.env.FX_API_URL,
      apiKey: process.env.FX_API_KEY,
      baseCurrency: process.env.FX_BASE_CURRENCY ?? 'USD',
      supportedCurrencies: (process.env.FX_SUPPORTED_CURRENCIES ?? 'USD,ETB')
        .split(',').map((currency) => currency.trim().toUpperCase()).filter(Boolean),
      cacheTtlHours: parseInt(process.env.FX_CACHE_TTL_HOURS ?? '12', 10),
    },
    telebirr: {
      appId: process.env.TELEBIRR_APP_ID ?? '',
      appSecret: process.env.TELEBIRR_APP_SECRET ?? '',
      privateKey: process.env.TELEBIRR_PRIVATE_KEY ?? '',
      publicKey: process.env.TELEBIRR_PUBLIC_KEY ?? '',
      shortCode: process.env.TELEBIRR_SHORT_CODE ?? '',
      notifyUrl: process.env.TELEBIRR_NOTIFY_URL ?? '',
      enabled: process.env.TELEBIRR_ENABLED === 'true',
    },
    platform: {
      defaultCommissionBps: parseInt(process.env.DEFAULT_COMMISSION_BPS ?? '1500', 10),
    },
    features: {
      payoutsEnabled: process.env.PAYOUTS_ENABLED === 'true',
      realPaymentsEnabled: process.env.REAL_PAYMENTS_ENABLED === 'true',
    },
    rateLimit: {
      ttlMs: parseInt(process.env.RATE_LIMIT_TTL_MS ?? '60000', 10),
      max: parseInt(process.env.RATE_LIMIT_MAX ?? '100', 10),
      authMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX ?? '10', 10),
    },
  };
}

export type AppConfig = ReturnType<typeof configuration>;

export function assertAdminMfaStartupConfig(config: ConfigService<AppConfig>): boolean {
  const nodeEnv = config.get('nodeEnv', { infer: true });
  const configured = config.get('security.adminMfaEnabled', { infer: true });
  if (nodeEnv === 'production' && configured === false) {
    throw new Error('Invalid configuration: ADMIN_MFA_ENABLED cannot be false in production.');
  }
  return nodeEnv === 'production' ? true : configured !== false;
}

export function isAdminMfaEnabled(config?: ConfigService<AppConfig>): boolean {
  if (!config) return true;
  const nodeEnv = config.get('nodeEnv', { infer: true });
  if (nodeEnv === 'production') return true;
  return config.get('security.adminMfaEnabled', { infer: true }) !== false;
}
