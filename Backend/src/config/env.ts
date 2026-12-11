import dotenv from "dotenv";

dotenv.config();

function parseCloudinaryEnv() {
  const clean = (val?: string) => (val && val !== "replace_me" ? val : "");
  let cloudName = clean(process.env.CLOUDINARY_CLOUD_NAME);
  let apiKey = clean(process.env.CLOUDINARY_API_KEY);
  let apiSecret = clean(process.env.CLOUDINARY_API_SECRET);

  if ((!cloudName || !apiKey || !apiSecret) && process.env.CLOUDINARY_URL) {
    try {
      const parsed = new URL(process.env.CLOUDINARY_URL);
      cloudName ||= parsed.hostname;
      apiKey ||= decodeURIComponent(parsed.username);
      apiSecret ||= decodeURIComponent(parsed.password);
    } catch {
      // Ignore malformed CLOUDINARY_URL; media service reports missing config cleanly.
    }
  }

  return { cloudName, apiKey, apiSecret };
}

const rawFrontendUrls = (process.env.FRONTEND_URL ?? "http://localhost:3000")
  .split(",")
  .map((url) => url.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// FRONTEND_URL may be a comma-separated allowlist for deployments with several origins.
const frontendUrls = Array.from(new Set(rawFrontendUrls));
// Redirects (Stripe success/cancel) can only point at one origin.
const frontendUrl = frontendUrls[0] ?? "http://localhost:3000";

function parseNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  isProduction: process.env.NODE_ENV === "production",
  port: parseNumber(process.env.PORT, 5000),
  mongodbUri: process.env.MONGODB_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  frontendUrl,
  frontendUrls,
  cors: {
    /**
     * Allow any https://*.vercel.app origin. Off by default in development,
     * on by default everywhere else — Vercel preview deployments run with
     * NODE_ENV=preview (not "production"), so gating on === "production"
     * rejected them with a headerless 403 (PreflightMissingAllowOriginHeader).
     * Set CORS_ALLOW_VERCEL_ORIGINS=false to restrict to the explicit allowlist.
     *
     * Trade-off: any Vercel-hosted site could then call this API. Auth uses
     * Bearer tokens (not cookies), so disable this if you need strict isolation.
     */
    allowVercelOrigins:
      process.env.CORS_ALLOW_VERCEL_ORIGINS !== undefined
        ? process.env.CORS_ALLOW_VERCEL_ORIGINS === "true"
        : (process.env.NODE_ENV ?? "development") !== "development",
  },
  cloudinary: {
    ...parseCloudinaryEnv(),
    /**
     * Optional. When set (and token-based auth is enabled for the cloud), playback
     * URLs carry an expiring __cld_token__, so a copied link dies within the TTL.
     * Without it, URLs are still signed + authenticated (never public), just not expiring.
     */
    authTokenKey: process.env.CLOUDINARY_AUTH_TOKEN_KEY || "",
    /** Seconds a signed playback URL stays usable. */
    playbackTtlSeconds: parseNumber(process.env.MEDIA_PLAYBACK_TTL_SECONDS, 7200),
  },
  stripe: {
    secretKey: (process.env.STRIPE_SECRET_KEY ?? "").trim(),
    webhookSecret: (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim(),
    platformFeePercent: parseNumber(process.env.PLATFORM_FEE_PERCENT, 20),
  },
  llm: {
    mode: process.env.LLM_MODE ?? "auto",
    apiKey: (process.env.LLM_API_KEY ?? "").trim(),
    baseUrl: (process.env.LLM_BASE_URL ?? "https://api.openai.com/v1").replace(/\/+$/, ""),
    model: process.env.LLM_MODEL ?? "gpt-4o-mini",
    /** Hard cap on tokens the model may generate per call (cost guard). */
    maxOutputTokens: parseNumber(process.env.LLM_MAX_OUTPUT_TOKENS, 1024),
    /** Hard cap on ReAct loop iterations — each iteration is one model call. */
    maxAgentSteps: parseNumber(process.env.LLM_MAX_AGENT_STEPS, 5),
    /** How many prior messages are replayed as context. */
    maxHistoryMessages: parseNumber(process.env.LLM_MAX_HISTORY_MESSAGES, 20),
    /** Per-user request budget for chat/agent calls. */
    requestsPerMinute: parseNumber(process.env.LLM_REQUESTS_PER_MINUTE, 20),
  },
} as const;

const DEV_JWT_FALLBACK = "dev_secret_fallback";

/**
 * Single source of truth for the JWT signing secret.
 * In production a missing secret is a hard error (never ship a known fallback).
 */
export function getJwtSecret(): string {
  if (env.jwtSecret) {
    return env.jwtSecret;
  }
  if (env.isProduction) {
    throw new Error("JWT_SECRET must be configured in production");
  }
  return DEV_JWT_FALLBACK;
}
