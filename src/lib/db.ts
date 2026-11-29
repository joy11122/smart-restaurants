import mongoose from "mongoose";
import { getEnv } from "@/lib/env";
import { getConnectionAction } from "@/lib/db-state";

type MongooseCache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };
// eslint-disable-next-line no-var
declare global { var mongooseCache: MongooseCache | undefined; }

const cache = globalThis.mongooseCache ?? { conn: null, promise: null };
globalThis.mongooseCache = cache;

export async function connectToDatabase() {
  const action = getConnectionAction(mongoose.connection.readyState, Boolean(cache.promise));
  if (action === "reuse") return mongoose;
  if (action === "connect") {
    cache.conn = null;
    cache.promise = null;
  }
  const env = getEnv();
  if (!env.MONGODB_URI) throw new Error("Database is not configured. Set MONGODB_URI.");
  if (!cache.promise) {
    cache.promise = mongoose.connect(env.MONGODB_URI, {
      dbName: env.MONGODB_DB_NAME,
      bufferCommands: false,
      serverSelectionTimeoutMS: 10_000,
    }).catch((error: unknown) => {
      cache.promise = null;
      throw error;
    });
  }
  cache.conn = await cache.promise;
  return cache.conn;
}
