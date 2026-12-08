import { createServer } from 'node:http';
import { env } from './config/env.js';
import { collections, connectDB, disconnectDB } from './db.js';
import { createApp } from './app.js';
import { logger } from './lib/logger.js';
import { initRealtime } from './realtime.js';

async function main() {
  await connectDB();
  if (env.DEMO_MODE && (await collections.users().countDocuments()) === 0) {
    const { seed } = await import('./scripts/seed.js');
    await seed();
    logger.info('Empty database: seeded the demo campus');
  }
  const server = createServer(createApp());
  initRealtime(server);
  server.listen(env.PORT, () => logger.info(`OneCampus API listening on http://localhost:${env.PORT}`));

  const shutdown = async () => {
    logger.info('Shutting down');
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error(err, 'Failed to start');
  process.exit(1);
});
