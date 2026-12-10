import { env } from "../config/env.js";
import { v2 as cloudinary } from "cloudinary";

/**
 * Validates Cloudinary credentials against the live API.
 * Run: npx tsx src/scripts/checkCloudinary.ts
 * Never prints the API key or secret.
 */
async function main(): Promise<void> {
  const { cloudName, apiKey, apiSecret } = env.cloudinary;

  console.log(`[check] cloud_name = ${cloudName || "(missing)"}`);
  console.log(`[check] api_key    = ${apiKey ? `(set, ${apiKey.length} chars)` : "(missing)"}`);
  console.log(
    `[check] api_secret = ${
      apiSecret
        ? `(set, ${apiSecret.length} chars${apiSecret.includes("*") ? ", CONTAINS '*'" : ""})`
        : "(missing)"
    }`,
  );

  if (!cloudName || !apiKey || !apiSecret) {
    console.error("[check] FAIL — credentials incomplete");
    process.exitCode = 1;
    return;
  }

  if (apiSecret.includes("*") || apiSecret.length < 20) {
    console.error(
      "[check] FAIL — the secret looks masked or truncated. Paste the real 27-character secret from the Cloudinary dashboard.",
    );
    process.exitCode = 1;
    return;
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });

  try {
    const result = await cloudinary.api.ping();
    console.log("[check] OK — Cloudinary accepted the credentials:", result.status);
  } catch (err) {
    console.error(
      "[check] FAIL — Cloudinary rejected the credentials:",
      err instanceof Error ? err.message : String(err),
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[check] fatal:", err);
  process.exit(1);
});
