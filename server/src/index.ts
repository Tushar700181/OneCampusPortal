import { createServer } from 'node:http';
import { env } from './config/env.js';
import { collections, connectDB, disconnectDB } from './db.js';
import { createApp } from './app.js';
import { logger } from './lib/logger.js';
import { initRealtime } from './realtime.js';

async function main() {
  await connectDB();
  if (env.DEMO_MODE) {
    const { seed, ensureDemoAccounts } = await import('./scripts/seed.js');
    if ((await collections.users().countDocuments()) === 0) {
      await seed();
      logger.info('Empty database: seeded the demo campus');
    } else {
      const created = await ensureDemoAccounts();
      if (created.length) logger.info({ created }, 'Added missing demo accounts');
    }
  } else {
    logger.info('DEMO_MODE is off: demo accounts are not created');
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
