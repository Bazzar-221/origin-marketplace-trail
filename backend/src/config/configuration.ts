import Joi from 'joi';

export const configValidationSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'staging', 'production').default('development'),
  PORT: Joi.number().default(3001),
  API_PREFIX: Joi.string().default('api/v1'),
  FRONTEND_URL: Joi.string().uri().required(),

  DATABASE_URL: Joi.string().required(),
  DATABASE_POOL_MAX: Joi.number().default(10),

  REDIS_HOST: Joi.string().default('localhost'),
  REDIS_PORT: Joi.number().default(6379),
  REDIS_PASSWORD: Joi.string().allow('').default(''),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_EXPIRES_IN: Joi.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: Joi.string().default('7d'),

  CORS_ORIGINS: Joi.string().required(),

  S3_ENDPOINT: Joi.string().uri().required(),
  S3_REGION: Joi.string().required(),
  S3_BUCKET: Joi.string().required(),
  S3_ACCESS_KEY_ID: Joi.string().required(),
  S3_SECRET_ACCESS_KEY: Joi.string().required(),
  S3_PUBLIC_BASE_URL: Joi.string().uri().required(),

  RESEND_API_KEY: Joi.string().required(),
  EMAIL_FROM: Joi.string().email().required(),

  CHAPA_SECRET_KEY: Joi.string().required(),
  CHAPA_PUBLIC_KEY: Joi.string().required(),
  CHAPA_WEBHOOK_SECRET: Joi.string().required(),
  CHAPA_WEBHOOK_AUTH_MODE: Joi.string().valid('hmac', 'token').default('hmac'),
  CHAPA_BASE_URL: Joi.string().uri().default('https://api.chapa.co/v2'),
  CHAPA_ENABLED: Joi.boolean().default(false),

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
  return {
    nodeEnv: process.env.NODE_ENV,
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
    s3: {
      endpoint: process.env.S3_ENDPOINT,
      region: process.env.S3_REGION,
      bucket: process.env.S3_BUCKET,
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL,
    },
    email: {
      resendApiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM,
    },
    chapa: {
      secretKey: process.env.CHAPA_SECRET_KEY,
      publicKey: process.env.CHAPA_PUBLIC_KEY,
      webhookSecret: process.env.CHAPA_WEBHOOK_SECRET,
      webhookAuthMode: process.env.CHAPA_WEBHOOK_AUTH_MODE ?? 'hmac',
      baseUrl: process.env.CHAPA_BASE_URL ?? 'https://api.chapa.co/v2',
      enabled: process.env.CHAPA_ENABLED === 'true',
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
