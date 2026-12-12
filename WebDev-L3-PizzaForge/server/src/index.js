import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import cors from 'cors';
import { env, SERVER_ROOT } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedIfEmpty } from './seed.js';
import { initSocket } from './services/socket.js';
import { startStockMonitor } from './services/stockMonitor.js';
import { getSettingsDoc } from './services/settings.js';
import authRoutes from './routes/auth.js';
import publicRoutes from './routes/public.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import { errorHandler, notFound } from './middleware/errors.js';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '8mb' })); // large enough for admin image uploads

// Basic security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use('/uploads', express.static(path.join(SERVER_ROOT, 'uploads'), { maxAge: '7d' }));
app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));
app.use('/api/auth', authRoutes);
app.use('/api', publicRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', notFound);

// In production the server also serves the built React app (client/dist)
const clientDist = path.resolve(SERVER_ROOT, '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use(errorHandler);

async function main() {
  await connectDB();
  await seedIfEmpty();
  await getSettingsDoc();

  const server = http.createServer(app);
  initSocket(server);
  await startStockMonitor();

  server.listen(env.port, () => {
    console.log(`\n🍕 PizzaForge API running on http://localhost:${env.port}`);
    console.log(`   Customer app : ${env.clientUrl}`);
    console.log(`   Admin panel  : ${env.clientUrl}/admin  (${env.adminEmail})\n`);
  });

  const shutdown = async () => {
    console.log('\nShutting down...');
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('❌ Failed to start:', err);
  process.exit(1);
});
