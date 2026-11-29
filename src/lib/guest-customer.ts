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
  const update = {
    $set: {
      ...(guest.name?.trim() ? { name: guest.name.trim() } : {}),
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
      lastSeenAt: now,
    },
    ...(guest.marketingConsent ? { $setOnInsert: { marketingConsentAt: now }, $currentDate: {} } : {}),
    $inc: { visitCount: 1, lifetimeSpend: Math.round(orderTotal * 100) / 100 },
  };

  try {
    const customer = await Customer.findOneAndUpdate(
      identity,
      { ...update, ...(guest.marketingConsent ? { $set: { ...update.$set, marketingConsent: true, marketingConsentAt: now } } : {}) },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    );
    return customer?._id ?? null;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      const existing = await Customer.findOne(identity);
      if (!existing) throw error;
      const customer = await Customer.findOneAndUpdate(
        { _id: existing._id, tenantId },
        {
          $set: {
            ...(guest.name?.trim() ? { name: guest.name.trim() } : {}),
            ...(phone ? { phone } : {}),
            ...(email ? { email } : {}),
            lastSeenAt: now,
            ...(guest.marketingConsent ? { marketingConsent: true, marketingConsentAt: now } : {}),
          },
          $inc: { visitCount: 1, lifetimeSpend: Math.round(orderTotal * 100) / 100 },
        },
        { new: true },
      );
      return customer?._id ?? null;
    }
    throw error;
  }
}
