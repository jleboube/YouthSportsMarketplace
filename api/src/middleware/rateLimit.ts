import { Request, Response, NextFunction } from 'express';
import { redis } from '../config/redis';

interface RateLimitOptions {
  /** Time window in milliseconds */
  windowMs: number;
  /** Maximum requests allowed within the window */
  maxRequests: number;
  /** Key prefix for Redis storage */
  keyPrefix: string;
}

/**
 * Creates a Redis-based sliding window rate limiter middleware.
 * Tracks requests per user (via JWT userId) within a time window.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const { windowMs, maxRequests, keyPrefix } = options;
  const windowSeconds = Math.ceil(windowMs / 1000);

  return async (req: Request, res: Response, next: NextFunction) => {
    // Use authenticated userId if available, fall back to IP
    const identifier = req.user?.userId || req.ip || 'anonymous';
    const redisKey = `ratelimit:${keyPrefix}:${identifier}`;

    try {
      const current = await redis.incr(redisKey);

      if (current === 1) {
        // First request in window — set expiry
        await redis.expire(redisKey, windowSeconds);
      }

      // Set rate limit headers
      const ttl = await redis.ttl(redisKey);
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - current)));
      res.set('X-RateLimit-Reset', String(Math.ceil(Date.now() / 1000) + ttl));

      if (current > maxRequests) {
        res.set('Retry-After', String(ttl));
        return res.status(429).json({
          status: 'error',
          message: 'Too many requests. Please try again later.',
        });
      }

      next();
    } catch (err) {
      // If Redis is down, allow the request through (fail open)
      console.error('[rateLimit] Redis error, allowing request:', err);
      next();
    }
  };
}

/** Pre-configured rate limiter for booking creation: 10 req / 60s per user */
export const bookingRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 10,
  keyPrefix: 'booking-create',
});
