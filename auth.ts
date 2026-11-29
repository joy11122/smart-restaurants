import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/user";
import { checkRateLimit } from "@/lib/rate-limit";
import { isConfiguredPlatformAdmin } from "@/lib/platform-admin-emails";

const credentialsSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(8).max(128) });
const providers = [Credentials({
  credentials: { email: {}, password: { type: "password" } },
  async authorize(raw, request) {
    const parsed = credentialsSchema.safeParse(raw);
    if (!parsed.success) return null;
    const email = parsed.data.email.toLowerCase();
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const rate = await checkRateLimit(`credentials:${email}:${ip}`, 10, 15 * 60 * 1000);
    if (!rate.allowed) return null;
    await connectToDatabase();
    const user = await User.findOne({ email }).select("+passwordHash");
    if (!user?.passwordHash || !user.emailVerified || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return null;
    if (isConfiguredPlatformAdmin(email) && user.platformRole !== "admin") {
      await User.updateOne({ _id: user._id }, { $set: { platformRole: "admin" } });
    }
    return { id: user._id.toString(), name: user.name, email: user.email, image: user.image || null };
  },
}) , ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? [Google({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, profile(profile) { return { id: profile.sub, name: profile.name, email: profile.email, image: profile.picture, emailVerified: profile.email_verified ? new Date() : null }; } })] : [])];
export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET, providers, session: { strategy: "jwt", maxAge: 604800 }, pages: { signIn: "/sign-in" },
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.email) return true;
      const emailVerified = (user as typeof user & { emailVerified?: Date | null }).emailVerified;
      if (!emailVerified) return false;
      await connectToDatabase();
      const normalizedEmail = user.email.toLowerCase();
      const update = isConfiguredPlatformAdmin(normalizedEmail)
        ? { $set: { name: user.name ?? "", image: user.image ?? "", emailVerified, platformRole: "admin" } }
        : { $set: { name: user.name ?? "", image: user.image ?? "", emailVerified }, $setOnInsert: { platformRole: "user" } };
      const record = await User.findOneAndUpdate({ email: normalizedEmail }, update, { new: true, upsert: true, runValidators: true });
      if (!record) return false;
      user.id = record._id.toString();
      return true;
    },
    async jwt({ token, user }) { if (user?.id) token.sub = user.id; return token; },
    async session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      if (session.user?.email) {
        await connectToDatabase();
        const record = await User.findOne({ email: session.user.email }).select("platformRole");
        session.user.platformRole = record?.platformRole ?? "user";
      }
      return session;
    },
  },
});
