import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { connectDB, sequelize } from './config/db';
import { seedDatabase } from './config/seed';
import { initSocket, closeSocket } from './socket';
import { startHoldSweeper, stopHoldSweeper } from './lib/holdSweeper';
import { logger } from './lib/logger';

// Ensure all model associations register before sync
import './models/User';
import './models/RefreshToken';
import './models/ParkingLot';
import './models/Slot';
import './models/Booking';
import './models/Payment';

async function bootstrap() {
  await connectDB();

  if (env.AUTO_SEED_DEMO) {
    await seedDatabase();
  }

  const app = createApp();
  const server = http.createServer(app);

  await initSocket(server);
  startHoldSweeper(15_000);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'ParkIt API server listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    stopHoldSweeper();
    await closeSocket();
    server.close(async () => {
      await sequelize.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Server failed to start');
  process.exit(1);
});
