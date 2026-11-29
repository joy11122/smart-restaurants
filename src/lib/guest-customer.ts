import mongoose from "mongoose";
import { Customer } from "@/models/customer";

type GuestDetails = {
  name?: string;
  phone?: string;
  email?: string;
  marketingConsent?: boolean;
};

function normalizePhone(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/[\s().-]/g, "");
  return /^\+?[0-9]{7,18}$/.test(normalized) ? normalized : null;
}

export async function recordGuestOrder(
  tenantId: mongoose.Types.ObjectId,
  guest: GuestDetails | undefined,
  orderTotal: number,
) {
  if (!guest) return null;
  const phone = normalizePhone(guest.phone);
  const email = guest.email?.trim().toLowerCase() || null;
  if (!phone && !email) return null;

  const identities = [
    ...(phone ? [{ tenantId, phone }] : []),
    ...(email ? [{ tenantId, email }] : []),
  ];
  const [phoneMatch, emailMatch] = await Promise.all([
    phone ? Customer.findOne({ tenantId, phone }).select("_id").lean() : null,
    email ? Customer.findOne({ tenantId, email }).select("_id").lean() : null,
  ]);
  if (phoneMatch && emailMatch && String(phoneMatch._id) !== String(emailMatch._id)) {
    throw new Error("Guest contact details belong to different customer profiles.");
  }

  const existing = phoneMatch ?? emailMatch;
  const now = new Date();
  const set: Record<string, unknown> = { lastSeenAt: now };
  if (guest.name?.trim()) set.name = guest.name.trim();
  if (phone) set.phone = phone;
  if (email) set.email = email;
  if (guest.marketingConsent) {
    set.marketingConsent = true;
    set.marketingConsentAt = now;
  }
  const increment = { orderCount: 1, lifetimeOrderValue: Math.round(orderTotal * 100) / 100 };

  if (existing) {
    const customer = await Customer.findOneAndUpdate(
      { _id: existing._id, tenantId },
      { $set: set, $inc: increment },
      { new: true },
    );
    return customer?._id ?? null;
  }

  try {
    const customer = await Customer.findOneAndUpdate(
      { $or: identities },
      { $set: set, $inc: increment },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    return customer?._id ?? null;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      const matches = await Customer.find({ $or: identities }).select("_id").limit(2).lean();
      if (matches.length !== 1) throw error;
      const customer = await Customer.findOneAndUpdate(
        { _id: matches[0]._id, tenantId },
        { $set: set, $inc: increment },
        { new: true },
      );
      return customer?._id ?? null;
    }
    throw error;
  }
}
