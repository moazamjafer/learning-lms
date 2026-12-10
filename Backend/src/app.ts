import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { PaymentController } from "./controllers/payment.controller.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { adminRouter } from "./routes/admin.routes.js";
import { authRouter } from "./routes/auth.routes.js";
import { courseRouter } from "./routes/course.routes.js";
import { healthRouter } from "./routes/health.routes.js";
import { mediaRouter } from "./routes/media.routes.js";
import { playbackRouter } from "./routes/playback.routes.js";
import { paymentRouter } from "./routes/payment.routes.js";
import { progressRouter } from "./routes/progress.routes.js";
import { chatRouter } from "./routes/chat.routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  const allowedOrigins = new Set(env.frontendUrls);
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin/non-browser requests have no Origin header.
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        // Surfaced in Vercel logs; without this a CORS block is invisible
        // server-side and looks like "the API is down".
        console.warn(
          `[cors] blocked origin "${origin}". Allowed: ${[...allowedOrigins].join(", ") || "(none)"}. ` +
            "Set FRONTEND_URL on the backend project to your deployed frontend origin.",
        );
        return callback(null, false);
      },
      credentials: true,
    }),
  );

  // All API routes live on a single router so it can be mounted twice: under
  // "/api" for normal use, and at root in case a proxy/platform strips the
  // prefix. Without this, a rewrite mismatch makes every route 404 in prod.
  const api = express.Router();

  // Stripe requires the raw body buffer to verify webhook signatures. This must
  // be registered before express.json() so the body is not parsed.
  api.post(
    "/stripe/webhook",
    express.raw({ type: "application/json" }),
    PaymentController.webhook,
  );

  api.use(express.json({ limit: "1mb" }));

  api.use("/health", healthRouter);
  api.use("/auth", authRouter);
  api.use("/admin", adminRouter);
  api.use("/courses", courseRouter);
  api.use("/media", mediaRouter);
  api.use("/playback", playbackRouter);
  api.use("/payments", paymentRouter);
  api.use("/progress", progressRouter);
  api.use("/chat", chatRouter);

  api.use((_req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  api.use(errorHandler);

  app.get("/", (_req, res) => {
    res.json({
      service: "Learning LMS API",
      status: "ok",
      health: "/api/health",
    });
  });

  app.use("/api", api);
  app.use("/", api);

  return app;
}
