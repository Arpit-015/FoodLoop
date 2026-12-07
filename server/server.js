import http from 'http';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initSocket } from './config/socket.js';
import { createApp } from './app.js';
import User from './models/User.js';
import { seedDatabase } from './scripts/seed.js';

async function ensureDemoSeedInDev() {
  if (env.nodeEnv !== 'development' || !env.useMemoryDb) {
    return;
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    console.log('[Server] Empty development database detected — seeding FoodLoop demo data...');
    const summary = await seedDatabase({ clearExisting: false });
    console.log('[Server] Demo seed completed:', summary);
  }
}

async function startServer() {
  await connectDB();
  await ensureDemoSeedInDev();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    console.log(`[Server] FoodLoop API listening on http://localhost:${env.port}`);
  });

  let shuttingDown = false;
  async function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`\n[Server] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  }

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGUSR2', () => shutdown('SIGUSR2'));
}

startServer().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
