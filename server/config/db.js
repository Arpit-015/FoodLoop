import fs from 'fs';
import net from 'net';
import path from 'path';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import { env } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
const LOCAL_DEV_MONGO_PORT = 27017;

function isPortReachable(host, port, timeoutMs = 800) {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (result) => {
      if (!settled) {
        settled = true;
        socket.destroy();
        resolve(result);
      }
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(port, host);
  });
}

function isProcessRunning(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function cleanStaleLockIfDead(dbDir) {
  const lockPath = path.join(dbDir, 'mongod.lock');
  if (!fs.existsSync(lockPath)) return;

  const content = fs.readFileSync(lockPath, 'utf8').trim();
  const pid = Number.parseInt(content, 10);
  if (content && Number.isInteger(pid) && isProcessRunning(pid)) {
    return;
  }

  // Only clear if the locking process is no longer alive
  try {
    fs.unlinkSync(lockPath);
  } catch {
    // Ignore if locked by OS
  }
}

export async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongodbUri;

  if (env.useMemoryDb) {
    const isTest = env.nodeEnv === 'test';

    if (!isTest && (await isPortReachable('127.0.0.1', LOCAL_DEV_MONGO_PORT))) {
      uri = `mongodb://127.0.0.1:${LOCAL_DEV_MONGO_PORT}/foodloop`;
      console.log(`[DB] Reusing active local MongoDB on port ${LOCAL_DEV_MONGO_PORT}`);
    } else {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const options = {};

      if (!isTest) {
        const dbDir = path.resolve(__dirname, '../.local-db');
        fs.mkdirSync(dbDir, { recursive: true });
        cleanStaleLockIfDead(dbDir);
        options.instance = {
          port: LOCAL_DEV_MONGO_PORT,
          dbPath: dbDir,
          storageEngine: 'wiredTiger'
        };
      }

      memoryServer = await MongoMemoryServer.create(options);
      uri = memoryServer.getUri('foodloop');
      console.log(
        `[DB] Running embedded MongoDB (${isTest ? 'in-memory test' : `local persistent .local-db on port ${LOCAL_DEV_MONGO_PORT}`})`
      );
    }
  }

  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);

  console.log(`[DB] Connected to MongoDB: ${mongoose.connection.name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
