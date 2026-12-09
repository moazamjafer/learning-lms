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
import { paymentRouter } from "./routes/payment.routes.js";
import { progressRouter } from "./routes/progress.routes.js";
import { chatRouter } from "./routes/chat.routes.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true,
    }),
  );

  // Stripe requires the raw body buffer to verify cryptographic webhook signatures.
  app.post(
    "/api/stripe/webhook",
    express.raw({ type: "application/json" }),
    PaymentController.webhook,
  );

  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({
      service: "Learning LMS API",
      status: "ok",
      health: "/api/health",
    });
  });

  app.use("/api/health", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);
  app.use("/api/courses", courseRouter);
  app.use("/api/media", mediaRouter);
  app.use("/api/payments", paymentRouter);
  app.use("/api/progress", progressRouter);
  app.use("/api/chat", chatRouter);

  app.use(errorHandler);
  return app;
}
