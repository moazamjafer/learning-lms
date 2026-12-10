import { createApp } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";

async function bootstrap(): Promise<void> {
  if (env.isProduction && !env.jwtSecret) {
    throw new Error("JWT_SECRET must be configured in production");
  }
  if (!env.jwtSecret) {
    console.warn("[server] JWT_SECRET is not set — using an insecure development fallback.");
  }

  const { cloudName, apiKey, apiSecret } = env.cloudinary;
  if (!cloudName || !apiKey || !apiSecret) {
    console.warn("[server] Cloudinary is not configured — course video upload will fail.");
  } else if (apiSecret.includes("*") || apiSecret.length < 20) {
    console.warn(
      "[server] CLOUDINARY_API_SECRET looks masked/truncated (len=" +
        apiSecret.length +
        "). Uploads will fail with 'Invalid Signature'. Paste the real 27-char secret.",
    );
  }

  await connectDatabase(env.mongodbUri);

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[server] Running on http://localhost:${env.port}`);
  });
}

bootstrap().catch((err) => {
  console.error("[server] Failed to start:", err);
  process.exit(1);
});
