import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const isTest = process.env.NODE_ENV === 'test';
const isProd = process.env.NODE_ENV === 'production';

function deriveSecret(master: string, domain: string): string {
  return crypto.createHmac('sha256', master).update(domain).digest('hex');
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5001),
  DATABASE_URL: z
    .string()
    .min(1)
    .default(isTest ? 'sqlite::memory:' : 'sqlite:./parkit.dev.sqlite'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default(isProd ? '' : 'parkit_dev_jwt_secret_change_in_prod_32chars'),
  JWT_REFRESH_SECRET: z.string().optional(),
  QR_SIGNING_SECRET: z.string().optional(),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  HOLD_TTL_MINUTES: z.coerce.number().int().min(1).max(30).default(5),
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173,http://localhost:5174,https://parkit-kappa.vercel.app'),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  ALLOW_MOCK_PAYMENTS: z
    .enum(['true', 'false'])
    .default(isProd ? 'false' : 'true')
    .transform((v) => v === 'true'),
  AUTO_SEED_DEMO: z
    .enum(['true', 'false'])
    .default(isTest ? 'false' : 'true')
    .transform((v) => v === 'true'),
  REDIS_URL: z.string().optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default(isTest ? 'silent' : 'info'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('FATAL: Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const jwtRefreshSecret =
  parsed.data.JWT_REFRESH_SECRET && parsed.data.JWT_REFRESH_SECRET.length >= 16
    ? parsed.data.JWT_REFRESH_SECRET
    : deriveSecret(parsed.data.JWT_SECRET, 'parkit:refresh:v2');

const qrSigningSecret =
  parsed.data.QR_SIGNING_SECRET && parsed.data.QR_SIGNING_SECRET.length >= 16
    ? parsed.data.QR_SIGNING_SECRET
    : deriveSecret(parsed.data.JWT_SECRET, 'parkit:qr:v2');

export const env = {
  ...parsed.data,
  JWT_REFRESH_SECRET: jwtRefreshSecret,
  QR_SIGNING_SECRET: qrSigningSecret,
  allowedOrigins: new Set(
    parsed.data.CLIENT_URL.split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  ),
};
