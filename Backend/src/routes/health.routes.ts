import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.json({
    status: "ok",
    db: dbReady ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});
