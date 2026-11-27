import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL wajib diisi"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET minimal 32 karakter"),
  APP_URL: z.string().url("APP_URL harus berupa URL valid").default("http://localhost:3000"),
  TZ: z.string().default("Asia/Jakarta"),
  AI_MODE: z.enum(["mock", "ollama"]).default("mock"),
  OLLAMA_URL: z.string().url().default("http://localhost:11434"),
  OLLAMA_MODEL: z.string().min(1).default("gemma3:4b"),
  AI_DAILY_LIMIT_PER_USER: z.coerce.number().int().positive().default(30),
  SEED_ADMIN_NAME: z.string().min(1).default("Administrator"),
  SEED_ADMIN_EMAIL: z.string().email().default("admin@internal.local"),
  SEED_ADMIN_PASSWORD: z.string().min(8).default("GantiPasswordAman123!"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse({
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    APP_URL: process.env.APP_URL,
    TZ: process.env.TZ,
    AI_MODE: process.env.AI_MODE,
    OLLAMA_URL: process.env.OLLAMA_URL,
    OLLAMA_MODEL: process.env.OLLAMA_MODEL,
    AI_DAILY_LIMIT_PER_USER: process.env.AI_DAILY_LIMIT_PER_USER,
    SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME,
    SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL,
    SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD,
  });

  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Konfigurasi environment tidak valid: ${details}`);
  }

  cachedEnv = parsed.data;
  return cachedEnv;
}
