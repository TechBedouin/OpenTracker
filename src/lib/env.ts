import { z } from "zod";

const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  DATABASE_URL: z.string().url().optional(),
  DIRECT_URL: z.string().url().optional(),

  NEXTAUTH_URL: z.string().url().optional(),
  NEXTAUTH_SECRET: z.string().min(1).optional(),

  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  APPLE_CLIENT_ID: z.string().optional(),
  APPLE_CLIENT_SECRET: z.string().optional(),

  AI_PROVIDER: z
    .enum(["openai", "anthropic", "openrouter", "gemini", "ollama", "mock"])
    .default("mock"),
  AI_MODEL: z.string().default("gpt-4o"),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().url().default("http://localhost:11434"),
  OLLAMA_MODEL: z.string().default("llama3.1"),

  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: z.string().url().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRO_PRICE_ID: z.string().optional(),
  STRIPE_PREMIUM_PRICE_ID: z.string().optional(),

  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("OpenTracker <hello@opentracker.app>"),

  SENTRY_DSN: z.string().url().optional(),
  POSTHOG_KEY: z.string().optional(),
  POSTHOG_HOST: z.string().url().default("https://app.posthog.com"),

  INNGEST_EVENT_KEY: z.string().optional(),
  INNGEST_SIGNING_KEY: z.string().optional(),
});

const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_NAME: z.string().default("OpenTracker"),
});

const clientEnvSource = {
  NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
};

const isServer = typeof window === "undefined";

const parsedServer = isServer ? serverSchema.safeParse(process.env) : null;
const parsedClient = clientSchema.safeParse(clientEnvSource);

if (isServer && parsedServer && !parsedServer.success) {
  console.error(
    "Invalid server environment variables:",
    JSON.stringify(parsedServer.error.flatten().fieldErrors, null, 2),
  );
  throw new Error("Invalid environment variables");
}

if (!parsedClient.success) {
  console.error(
    "Invalid public environment variables:",
    JSON.stringify(parsedClient.error.flatten().fieldErrors, null, 2),
  );
  throw new Error("Invalid public environment variables");
}

const serverData = parsedServer?.success ? parsedServer.data : {};
const clientData = parsedClient.success ? parsedClient.data : clientSchema.parse({});

export const env = {
  ...serverData,
  ...clientData,
} as z.infer<typeof serverSchema> & z.infer<typeof clientSchema>;

export type Env = z.infer<typeof serverSchema> & z.infer<typeof clientSchema>;
