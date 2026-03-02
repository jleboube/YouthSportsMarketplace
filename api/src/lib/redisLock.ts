import { redis } from '../config/redis';
import crypto from 'crypto';

/**
 * Distributed lock using Redis SET NX EX pattern.
 * Prevents concurrent booking creation for the same coach + time window.
 */

const LOCK_PREFIX = 'booking:lock:';

/**
 * Attempt to acquire a distributed lock.
 * @param key - Lock identifier (e.g., `{coachProfileId}:{dateHour}`)
 * @param ttlMs - Lock TTL in milliseconds (default: 10 seconds)
 * @returns Lock token if acquired, null if lock already held
 */
export async function acquireLock(
  key: string,
  ttlMs: number = 10_000,
): Promise<string | null> {
  const token = crypto.randomUUID();
  const lockKey = `${LOCK_PREFIX}${key}`;
  const ttlSeconds = Math.ceil(ttlMs / 1000);

  // SET key token NX EX ttl — only sets if key doesn't exist
  const result = await redis.set(lockKey, token, 'EX', ttlSeconds, 'NX');

  return result === 'OK' ? token : null;
}

/**
 * Release a distributed lock. Only releases if the token matches
 * (prevents releasing a lock held by another process).
 * Uses Redis Lua scripting for atomic check-and-delete.
 * @param key - Lock identifier
 * @param token - Token returned by acquireLock
 */
export async function releaseLock(key: string, token: string): Promise<void> {
  const lockKey = `${LOCK_PREFIX}${key}`;

  // Atomic check-and-delete via Redis EVAL with Lua script.
  // This is the standard Redis distributed lock release pattern (Redlock).
  // NOTE: This uses Redis server-side Lua execution, NOT JavaScript eval().
  const luaScript = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;

  await (redis as any).call('EVAL', luaScript, '1', lockKey, token);
}

/**
 * Build a lock key for a booking slot.
 * Uses 1-hour granularity so nearby slots share a lock.
 */
export function buildBookingLockKey(
  coachProfileId: string,
  scheduledAt: Date,
): string {
  const dateHour = scheduledAt.toISOString().slice(0, 13); // YYYY-MM-DDTHH
  return `${coachProfileId}:${dateHour}`;
}
