import { Router, Request, Response } from 'express';
import { db } from '../config/database';
import { redis } from '../config/redis';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const services: Record<string, string> = {
    database: 'down',
    redis: 'down',
  };

  try {
    await db.raw('SELECT 1');
    services.database = 'up';
  } catch {
    // database unreachable -- leave as 'down'
  }

  try {
    const pong = await redis.ping();
    if (pong === 'PONG') {
      services.redis = 'up';
    }
  } catch {
    // redis unreachable -- leave as 'down'
  }

  const allHealthy = Object.values(services).every((s) => s === 'up');

  res.status(allHealthy ? 200 : 503).json({
    status: allHealthy ? 'ok' : 'degraded',
    timestamp: new Date().toISOString(),
    services,
  });
});

export default router;
