import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/db";
import { Order } from "@/models/order";

export async function getRecentOrderAnalytics(tenantId: string) {
  if (!mongoose.isValidObjectId(tenantId)) throw new Error("Invalid tenant ID.");
  await connectToDatabase();
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [summary] = await Order.aggregate([
    { $match: { tenantId: new mongoose.Types.ObjectId(tenantId), createdAt: { $gte: since }, status: { $ne: "cancelled" } } },
    { $group: { _id: null, orderCount: { $sum: 1 }, orderValue: { $sum: "$total" } } },
  ]);
  return summary ?? { orderCount: 0, orderValue: 0 };
}
