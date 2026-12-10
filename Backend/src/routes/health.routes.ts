import { Router } from "express";
import mongoose from "mongoose";
import { env } from "../config/env.js";

export const healthRouter = Router();

/**
 * Liveness + configuration probe.
 *
 * Exposes only booleans (never secret values) so a deployment problem can be
 * diagnosed with one request from a browser or curl. In particular it shows
 * whether CORS will accept the calling origin, which is the usual cause of
 * "the backend is not wired up to the frontend".
 */
healthRouter.get("/", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const origin = req.headers.origin;
  const originAllowed = origin ? env.frontendUrls.includes(origin) : null;

  res.json({
    status: "ok",
    db: dbReady ? "connected" : "disconnected",
    runtime: {
      node: process.version,
      env: env.nodeEnv,
    },
    config: {
      mongodbUri: Boolean(env.mongodbUri),
      jwtSecret: Boolean(env.jwtSecret),
      stripeSecretKey: Boolean(env.stripe.secretKey),
      stripeWebhookSecret: Boolean(env.stripe.webhookSecret),
      cloudinary: Boolean(env.cloudinary.cloudName && env.cloudinary.apiSecret),
      llmApiKey: Boolean(env.llm.apiKey),
      llmModel: env.llm.model,
    },
    cors: {
      // Configured allowlist (not a secret). Use this to compare with your
      // deployed frontend origin.
      allowedOrigins: env.frontendUrls,
      requestOrigin: origin ?? null,
      requestOriginAllowed: originAllowed,
    },
    timestamp: new Date().toISOString(),
  });
});
