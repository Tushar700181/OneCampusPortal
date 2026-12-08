import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pinoHttp } from 'pino-http';
import { env, isProd } from './config/env.js';
import { getDB } from './db.js';
import { logger } from './lib/logger.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { adminRouter } from './modules/admin.routes.js';
import { authRouter } from './modules/auth.routes.js';
import { cafeRouter } from './modules/cafe.routes.js';
import { complaintsRouter } from './modules/complaints.routes.js';
import { dashboardRouter } from './modules/dashboard.routes.js';
import { facultyRouter } from './modules/faculty.routes.js';
import { filesRouter } from './modules/files.routes.js';
import { leavesRouter } from './modules/leaves.routes.js';
import { placementsRouter } from './modules/placements.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'img-src': ["'self'", 'data:', 'blob:', 'https:'],
          'connect-src': ["'self'", 'ws:', 'wss:'],
          'frame-src': ["'self'", 'https://www.google.com'],
          'script-src': ["'self'", "'unsafe-inline'"],
          // The legacy campus-map pages use inline onclick handlers.
          'script-src-attr': ["'unsafe-inline'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }),
  );
  app.use(cors({ origin: env.CLIENT_ORIGIN.split(','), credentials: true }));
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  if (env.NODE_ENV !== 'test') app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => !req.url?.startsWith('/api') } }));

  app.get('/api/health', async (_req, res) => {
    let db = 'down';
    try {
      await getDB().command({ ping: 1 });
      db = 'up';
    } catch {
      /* reported below */
    }
    res.json({ status: 'ok', db, demo: Boolean(env.DEMO_MODE), time: new Date().toISOString() });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/cafe', cafeRouter);
  app.use('/api/complaints', complaintsRouter);
  app.use('/api/leaves', leavesRouter);
  app.use('/api/faculty', facultyRouter);
  app.use('/api/placements', placementsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/files', filesRouter);
  app.use('/api', notFoundHandler);

  // In production the API also serves the built React app (one service, one URL, same-origin cookies).
  const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
  if (isProd && existsSync(clientDist)) {
    app.use(express.static(clientDist, { maxAge: '7d', index: false }));
    app.get(/^(?!\/api|\/socket\.io).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
