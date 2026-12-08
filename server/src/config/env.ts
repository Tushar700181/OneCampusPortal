import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  FACULTY_SIGNUP_KEY: z.string().default('faculty-demo-key'),
  ADMIN_SIGNUP_KEY: z.string().default('admin-demo-key'),
  TPO_SIGNUP_KEY: z.string().default('tpo-demo-key'),
  VENDOR_SIGNUP_KEY: z.string().default('vendor-demo-key'),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((v) => v === '1' || v === 'true'),
  TZ_OFFSET_MINUTES: z.coerce.number().default(330),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
