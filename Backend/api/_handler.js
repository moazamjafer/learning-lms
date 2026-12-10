import { applyCorsHeaders, isOriginAllowed } from "../dist/config/cors.js";
import { createApp } from "../dist/app.js";
import { connectDatabase } from "../dist/config/db.js";
import { env } from "../dist/config/env.js";

/**
 * Shared Vercel function handler.
 *
 * Imports the COMPILED output in ../dist (produced by `npm run build`). Importing
 * the TypeScript sources would require the bundler to map NodeNext `.js`
 * specifiers back to `.ts`, which Vercel's function bundler does not do reliably.
 *
 * Files prefixed with "_" are not exposed as routes.
 */

const app = createApp();

export default async function handler(req, res) {
  // 1. CORS first, before anything can fail. A 503 or crash without these
  //    headers is reported by the browser as a CORS error, hiding the real cause.
  applyCorsHeaders(req, res);

  // 2. Answer preflight immediately. It must not wait on the database, otherwise
  //    a slow or unreachable Mongo turns into "preflight blocked by CORS policy".
  if (req.method === "OPTIONS") {
    if (!isOriginAllowed(req.headers.origin)) {
      res.statusCode = 403;
      res.setHeader("Content-Type", "application/json");
      res.end(
        JSON.stringify({
          error: "Origin not allowed by CORS",
          origin: req.headers.origin ?? null,
          allowedOrigins: env.frontendUrls,
        }),
      );
      return;
    }
    res.statusCode = 204;
    res.end();
    return;
  }

  // 3. Connect, and keep the response CORS-readable even if it fails.
  try {
    await connectDatabase(env.mongodbUri);
  } catch (error) {
    console.error("[api] database connection failed:", error);
    res.statusCode = 503;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        error: "Database unavailable",
        hint: "Check MONGODB_URI and Atlas network access (0.0.0.0/0).",
      }),
    );
    return;
  }

  await new Promise((resolve, reject) => {
    res.on("finish", resolve);
    res.on("close", resolve);
    res.on("error", reject);
    app(req, res);
  });
}
