import { createHash, randomBytes } from "node:crypto";
import { AuthToken } from "@/models/auth-token";

export async function createAuthToken(userId: string, purpose: "email_verification" | "password_reset", ttlMs: number) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await AuthToken.deleteMany({ userId, purpose });
  await AuthToken.create({ userId, purpose, tokenHash, expiresAt: new Date(Date.now() + ttlMs) });
  return token;
}

export async function consumeAuthToken(token: string, purpose: "email_verification" | "password_reset") {
  if (!/^[a-f0-9]{64}$/i.test(token)) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  return AuthToken.findOneAndDelete({ tokenHash, purpose, expiresAt: { $gt: new Date() } });
}
