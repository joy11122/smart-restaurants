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
  const collection = RateLimit.collection;
  const result = await collection.findOneAndUpdate(
    { _id: bucketId },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(resetAt.getTime() + windowMs) } },
    { upsert: true, returnDocument: "after" },
  );
  const updated = result as { count?: number } | null;
  const count = updated?.count ?? (await collection.findOne({ _id: bucketId }))?.count ?? limit + 1;
  return { allowed: count <= limit, remaining: Math.max(0, limit - count), resetAt };
}
