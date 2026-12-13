import { z } from "zod";

const environmentSchema = z.object({
  APP_URL: z.url().default("http://localhost:3000"),
  SESSION_SECRET: z.string().min(32).default("development-only-secret-change-me-now"),
  MONITORING_SECRET: z.union([z.string().min(32), z.literal("")]).default(""),
  TRUSTED_PROXY_DEPTH: z.coerce.number().int().min(0).max(10).default(0),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().default("postgresql://geckopilot:geckopilot@localhost:5432/geckopilot"),
  REDIS_URL: z.union([z.url(), z.literal("")]).default(""),
  COINGECKO_PLAN: z.enum(["keyless", "demo", "pro"]).default("keyless"),
  COINGECKO_API_KEY: z.string().optional().default(""),
  SOLANA_RPC_URL: z.url().default("https://api.mainnet-beta.solana.com"),
  SOLANA_NETWORK: z.literal("mainnet-beta").default("mainnet-beta"),
  AI_BASE_URL: z.union([z.url(), z.literal("")]).default(""),
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AI_STRUCTURED_OUTPUTS: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  AI_MAX_STEPS: z.coerce.number().int().min(2).max(12).default(6),
  STABLECOIN_IDS: z.string().optional().default("")
});

const parsed = environmentSchema.parse(process.env);

if (parsed.NODE_ENV === "production" && parsed.SESSION_SECRET === "development-only-secret-change-me-now") {
  throw new Error("SESSION_SECRET must be changed in production");
}

if (parsed.COINGECKO_PLAN !== "keyless" && !parsed.COINGECKO_API_KEY) {
  throw new Error("COINGECKO_API_KEY is required for demo or pro plans");
}

export const env = {
  ...parsed,
  aiConfigured: Boolean(parsed.AI_BASE_URL && parsed.AI_API_KEY && parsed.AI_MODEL),
  stablecoinIds: parsed.STABLECOIN_IDS.split(",").map((value) => value.trim()).filter(Boolean)
};
