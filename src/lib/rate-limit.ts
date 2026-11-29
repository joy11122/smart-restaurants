import { createHash } from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { RateLimit } from "@/models/rate-limit";

type RateLimitResult = { allowed: boolean; remaining: number; resetAt: Date };

export async function checkRateLimit(key: string, limit: number, windowMs: number): Promise<RateLimitResult> {
  if (!key.trim() || !Number.isInteger(limit) || limit < 1 || !Number.isInteger(windowMs) || windowMs < 1000) {
    throw new Error("Invalid rate limit configuration.");
  }
  await connectToDatabase();
  const now = Date.now();
  const window = Math.floor(now / windowMs);
  const resetAt = new Date((window + 1) * windowMs);
  const digest = createHash("sha256").update(key).digest("hex");
  const bucketId = `${digest}:${window}`;
  const collection = RateLimit.collection as unknown as {
    findOneAndUpdate(filter: { _id: string }, update: { $inc: { count: number }; $setOnInsert: { expiresAt: Date } }, options: { upsert: true; returnDocument: "after" }): Promise<{ count?: number } | null>;
    findOne(filter: { _id: string }): Promise<{ count?: number } | null>;
  };
  const result = await collection.findOneAndUpdate(
    { _id: bucketId },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt.getTime() + windowMs) } },
    { upsert: true, returnDocument: "after" },
  );
  const count = result?.count ?? (await collection.findOne({ _id: bucketId }))?.count ?? limit + 1;
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}
