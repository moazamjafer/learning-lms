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

export const env = {
  port: Number(process.env.PORT ?? 5000),
  mongodbUri: process.env.MONGODB_URI ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "15m",
  frontendUrl: (process.env.FRONTEND_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
  cloudinary: parseCloudinaryEnv(),
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY ?? "",
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
    platformFeePercent: Number(process.env.PLATFORM_FEE_PERCENT ?? 20),
  },
} as const;
