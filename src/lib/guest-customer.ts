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

  const identity = phone ? { tenantId, phone } : { tenantId, email };
  const now = new Date();
  const set: Record<string, unknown> = { lastSeenAt: now };
  if (guest.name?.trim()) set.name = guest.name.trim();
  if (phone) set.phone = phone;
  if (email) set.email = email;
  if (guest.marketingConsent) {
    set.marketingConsent = true;
    set.marketingConsentAt = now;
  }
  const update = {
    $set: set,
    $inc: { visitCount: 1, lifetimeSpend: Math.round(orderTotal * 100) / 100 },
    $setOnInsert: { firstSeenAt: now },
  };

  try {
    const customer = await Customer.findOneAndUpdate(identity, update, {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    });
    return customer?._id ?? null;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      const existing = await Customer.findOne(identity);
      if (!existing) throw error;
      const customer = await Customer.findOneAndUpdate(
        { _id: existing._id, tenantId },
        { $set: set, $inc: update.$inc },
        { new: true },
      );
      return customer?._id ?? null;
    }
    throw error;
  }
}
