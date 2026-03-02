import Redis from 'ioredis';
import { config } from './env';

export const redis = new Redis({
  host: config.redis.host,
  port: config.redis.port,
  maxRetriesPerRequest: null, // Required by BullMQ
  retryStrategy(times: number): number | null {
    if (times > 10) {
      console.error('[redis] Max connection retries exceeded');
      return null;
    }
    // Exponential backoff capped at 3 seconds
    return Math.min(times * 200, 3000);
  },
});

redis.on('connect', () => {
  console.log('[redis] Connected');
});

redis.on('error', (err: Error) => {
  console.error('[redis] Connection error:', err.message);
});
