import type { NextFunction, Request, Response } from "express";
import { env } from "./env.js";

/**
 * CORS handling.
 *
 * Written by hand rather than using the `cors` package for one reason: when an
 * origin is rejected, `cors` emits NO headers at all, which the browser reports
 * as the confusing "No 'Access-Control-Allow-Origin' header is present". That
 * hid a misconfigured FRONTEND_URL behind an error that looked like a crash.
 *
 * Here every response — including preflight, 401, 404, 500 and the serverless
 * 503 — carries `Vary: Origin`, so caches behave and the failure is debuggable.
 */

const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";

const ALLOWED_HEADERS = [
  "Content-Type",
  "Authorization",
  "Accept",
  "Origin",
  "X-Requested-With",
  "stripe-signature",
].join(", ");

const EXPOSED_HEADERS = "Content-Length, Retry-After";

function normalize(origin: string): string {
  return origin.trim().toLowerCase().replace(/\/+$/, "");
}

const configuredOrigins = env.frontendUrls.map(normalize);

/** True when the origin belongs to this deployment's Vercel preview domains. */
function isVercelPreview(origin: string): boolean {
  if (!env.cors.allowVercelOrigins) return false;
  try {
    const { protocol, hostname } = new URL(origin);
    if (protocol !== "https:") return false;
    return hostname === "vercel.app" || hostname.endsWith(".vercel.app");
  } catch {
    return false;
  }
}

function isLocalhost(origin: string): boolean {
  if (env.isProduction) return false;
  try {
    const { hostname, protocol } = new URL(origin);
    return (
      (protocol === "http:" || protocol === "https:") &&
      (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]")
    );
  } catch {
    return false;
  }
}

/** Can this browser origin call the API? */
export function isOriginAllowed(origin?: string | null): boolean {
  if (!origin) return true; // server-to-server (Stripe, curl) sends no Origin
  const value = normalize(origin);
  if (configuredOrigins.includes(value)) return true;
  if (isLocalhost(value)) return true;
  if (isVercelPreview(value)) return true;
  return false;
}

/**
 * Applies CORS headers to a response. Safe to call more than once.
 * `Vary: Origin` is always set so CDNs never serve one origin's response to another.
 */
export function applyCorsHeaders(req: Request | { headers: Record<string, unknown> }, res: Response): void {
  const origin = typeof req.headers.origin === "string" ? req.headers.origin : undefined;

  if (!res.getHeader("Vary")) {
    res.setHeader("Vary", "Origin");
  }

  if (!isOriginAllowed(origin)) {
    // No allow-origin header on purpose: the browser must block this.
    return;
  }

  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  } else {
    // Non-browser caller: harmless, keeps curl output readable.
    res.setHeader("Access-Control-Allow-Origin", "*");
  }

  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", ALLOWED_METHODS);
  res.setHeader(
    "Access-Control-Allow-Headers",
    (req.headers["access-control-request-headers"] as string | undefined) ?? ALLOWED_HEADERS,
  );
  res.setHeader("Access-Control-Expose-Headers", EXPOSED_HEADERS);
  res.setHeader("Access-Control-Max-Age", "86400");
}

/**
 * Express middleware. Answers preflight and short-circuits it so it never
 * reaches auth middleware, the router or the 404 handler.
 */
export function corsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  applyCorsHeaders(req, res);

  if (req.method === "OPTIONS") {
    if (!isOriginAllowed(origin)) {
      console.warn(
        `[cors] preflight rejected for origin "${origin}". Allowed origins: ` +
          `${configuredOrigins.join(", ") || "(none)"}` +
          `${env.cors.allowVercelOrigins ? " + *.vercel.app" : ""}. ` +
          "Set FRONTEND_URL on the backend project to your exact frontend origin.",
      );
      res.status(403).json({
        error: "Origin not allowed by CORS",
        origin: origin ?? null,
        allowedOrigins: env.frontendUrls,
        allowVercelOrigins: env.cors.allowVercelOrigins,
      });
      return;
    }
    res.status(204).end();
    return;
  }

  next();
}
