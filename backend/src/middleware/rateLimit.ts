import type { NextFunction, Request, Response } from "express";

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  message: string;
  now?: () => number;
}

interface RateLimitBucket {
  count: number;
  resetAtMs: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw.trim());
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

/**
 * Extracts the client IP from Express's req.ip (never reading untrusted
 * X-Forwarded-For headers directly unless Express trust proxy is enabled).
 */
export function getSafeClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || "unknown";
  return ip.replace(/^::ffff:/, "");
}

export function createRateLimiter(options: RateLimiterOptions) {
  const windowMs = options.windowMs;
  const maxRequests = options.maxRequests;
  const message = options.message;
  const now = options.now ?? (() => Date.now());

  const buckets = new Map<string, RateLimitBucket>();

  function pruneExpired(currentNow: number): void {
    if (buckets.size < 1000) return;
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAtMs <= currentNow) {
        buckets.delete(key);
      }
    }
  }

  return function rateLimitMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): void {
    const currentNow = now();
    pruneExpired(currentNow);

    const clientIp = getSafeClientIp(req);
    const existing = buckets.get(clientIp);

    let bucket: RateLimitBucket;
    if (!existing || existing.resetAtMs <= currentNow) {
      bucket = {
        count: 1,
        resetAtMs: currentNow + windowMs,
      };
      buckets.set(clientIp, bucket);
    } else {
      bucket = {
        count: existing.count + 1,
        resetAtMs: existing.resetAtMs,
      };
      buckets.set(clientIp, bucket);
    }

    const remaining = Math.max(0, maxRequests - bucket.count);
    const resetUnixSeconds = Math.ceil(bucket.resetAtMs / 1000);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.resetAtMs - currentNow) / 1000)
    );

    res.setHeader("X-RateLimit-Limit", String(maxRequests));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader("X-RateLimit-Reset", String(resetUnixSeconds));

    if (bucket.count > maxRequests) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        ok: false,
        code: "RATE_LIMIT_EXCEEDED",
        error: message,
        retryAfterSeconds,
        fallbackToManual: true,
      });
      return;
    }

    next();
  };
}

export function createConfiguredIntakeRateLimiter() {
  return createRateLimiter({
    windowMs: parsePositiveInt(process.env.INTAKE_RATE_LIMIT_WINDOW_MS, 900_000),
    maxRequests: parsePositiveInt(process.env.INTAKE_RATE_LIMIT_MAX, 20),
    message:
      "Too many AI intake requests from your IP address. Please wait a few minutes or use the manual workload form below.",
  });
}

export function createConfiguredLeadsRateLimiter() {
  return createRateLimiter({
    windowMs: parsePositiveInt(process.env.LEADS_RATE_LIMIT_WINDOW_MS, 900_000),
    maxRequests: parsePositiveInt(process.env.LEADS_RATE_LIMIT_MAX, 10),
    message:
      "Too many submissions from your IP address. Please wait a few minutes before trying again.",
  });
}
