import { createApp } from "../dist/app.js";
import { connectDatabase } from "../dist/config/db.js";
import { env } from "../dist/config/env.js";

/**
 * Shared Vercel function handler.
 *
 * This file imports the COMPILED output in ../dist (produced by `npm run build`,
 * configured as the Vercel build command). Importing the TypeScript sources
 * instead would require the bundler to map NodeNext `.js` specifiers back to
 * `.ts` files, which Vercel's function bundler does not reliably do.
 *
 * Files prefixed with "_" are not exposed as routes, so this module is only
 * imported by api/index.js and api/[...path].js.
 */

const app = createApp();

export default async function handler(req, res) {
  try {
    // Memoised inside the module, so warm invocations reuse the connection.
    await connectDatabase(env.mongodbUri);
  } catch (error) {
    console.error("[api] database connection failed:", error);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "Database unavailable" }));
    return;
  }

  await new Promise((resolve, reject) => {
    res.on("finish", resolve);
    res.on("close", resolve);
    res.on("error", reject);
    app(req, res);
  });
}
