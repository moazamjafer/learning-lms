import type { NextFunction, Request, Response } from "express";

/**
 * Minimal in-memory sliding-window rate limiter.
 *
 * Scope: per process. If you run multiple backend instances, each keeps its own
 * counters — put a shared store (Redis) in front before relying on this for
 * billing-grade limits. It is still a hard stop for a single runaway client.
 */

interface Bucket {
  hits: number[];
}

export function rateLimit({
  windowMs,
  max,
  keyPrefix = "rl",
}: {
  windowMs: number;
  max: number;
  keyPrefix?: string;
}) {
  const buckets = new Map<string, Bucket>();

  // Opportunistic cleanup so the map cannot grow without bound.
  const sweep = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, bucket] of buckets) {
      if (bucket.hits.length === 0 || bucket.hits[bucket.hits.length - 1] < cutoff) {
        buckets.delete(key);
      }
    }
  }, windowMs * 5);
  sweep.unref?.();

  return function limiter(req: Request, res: Response, next: NextFunction): void {
    const identity = req.user?.id;
    if (!identity) {
      // Auth middleware runs first; without an identity we cannot attribute cost.
      next();
      return;
    }

    const key = `${keyPrefix}:${identity}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const bucket = buckets.get(key) ?? { hits: [] };

    bucket.hits = bucket.hits.filter((stamp) => stamp >= cutoff);

    if (bucket.hits.length >= max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((bucket.hits[0] + windowMs - now) / 1000),
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: `Rate limit exceeded. Try again in ${retryAfterSeconds}s.`,
      });
      return;
    }

    bucket.hits.push(now);
    buckets.set(key, bucket);
    next();
  };
}
