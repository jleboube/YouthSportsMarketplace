import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import compression from 'compression';
import { config } from './config/env';
import { db } from './config/database';
import { errorHandler } from './middleware/errorHandler';
import routes from './routes';

const app = express();

// ---------------------------------------------------------------------------
// Global middleware
// ---------------------------------------------------------------------------

app.use(helmet());
app.use(cors());
app.use(compression());
app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

app.use('/api/v1', routes);

// ---------------------------------------------------------------------------
// Error handling (must be registered after routes)
// ---------------------------------------------------------------------------

app.use(errorHandler);

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

async function start(): Promise<void> {
  try {
    // Run pending migrations on startup
    console.log('[db] Running migrations...');
    await db.migrate.latest();
    console.log('[db] Migrations complete');

    // Run seeds in development (idempotent)
    if (config.nodeEnv === 'development') {
      try {
        console.log('[db] Running seeds...');
        await db.seed.run();
        console.log('[db] Seeds complete');
      } catch (seedErr) {
        console.error('[db] Seed failed:', seedErr);
      }
    }
  } catch (err) {
    console.error('[db] Migration failed:', err);
    // Continue startup -- the health endpoint will report database as down
  }

  app.listen(config.port, () => {
    console.log(
      `[server] CoachConnect API running on port ${config.port} (${config.nodeEnv})`,
    );
  });
}

start();

export default app;
