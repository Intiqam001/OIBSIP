import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';
import { env, SERVER_ROOT } from './env.js';

let memoryServer = null;

/**
 * Connects to MongoDB.
 *  - If MONGODB_URI is set  -> uses it (local MongoDB or MongoDB Atlas).
 *  - Otherwise              -> starts an embedded MongoDB (mongodb-memory-server)
 *                              that stores data on disk in server/data/db,
 *                              so nothing has to be installed or signed up for.
 */
export async function connectDB() {
  let uri = env.mongoUri;
  let mode = 'external';

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.join(SERVER_ROOT, 'data', 'db');
    fs.mkdirSync(dbPath, { recursive: true });
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger', port: Number(process.env.EMBEDDED_DB_PORT) || 27027 },
    });
    uri = memoryServer.getUri('pizzaforge');
    mode = 'embedded';
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`🍃 MongoDB connected (${mode === 'embedded' ? 'built-in local database' : 'external MONGODB_URI'})`);
  if (mode === 'embedded') console.log(`   View it in MongoDB Compass: ${uri}`);
  return mode;
}

export function dbMode() {
  return env.mongoUri ? 'external' : 'embedded';
}

export async function disconnectDB() {
  // Flush every write to disk before stopping the built-in database.
  // (On Windows the embedded mongod is terminated abruptly, so recent writes could otherwise be lost.)
  if (memoryServer) {
    try {
      await mongoose.connection.db.admin().command({ fsync: 1 });
    } catch {
      /* ignore */
    }
  }
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop({ doCleanup: false });
}
