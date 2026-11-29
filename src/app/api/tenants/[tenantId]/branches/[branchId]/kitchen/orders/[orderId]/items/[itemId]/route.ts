import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { auth } from "../../../../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Order } from "@/models/order";
import { canAccessKitchenDisplay } from "@/lib/kitchen-queue";
import { canTransitionKitchenItem } from "@/lib/kitchen-stations";
import { logServerError } from "@/lib/server-logger";

type Context = { params: Promise<{ tenantId: string; branchId: string; orderId: string; itemId: string }> };
const updateSchema = z.object({ status: z.enum(["preparing", "ready"]) });

export async function PATCH(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId, orderId, itemId } = await params;
    if (![tenantId, branchId, orderId, itemId].every(mongoose.isValidObjectId)) {
      return NextResponse.json({ error: "Invalid kitchen item reference." }, { status: 400 });
    }
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !canAccessKitchenDisplay(access.membership.role)) {
      return NextResponse.json({ error: "Kitchen display access required." }, { status: 403 });
    }
    const parsed = updateSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Choose a valid preparation status." }, { status: 400 });
    await connectToDatabase();

    const order = await Order.findOne({ _id: orderId, tenantId, branchId }).select("status items._id items.kitchenStatus").lean() as {
      status: string; items: Array<{ _id: mongoose.Types.ObjectId; kitchenStatus?: string }>;
    } | null;
    if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
    if (!["accepted", "preparing"].includes(order.status)) {
      return NextResponse.json({ error: "Accept this order before preparing its items." }, { status: 409 });
    }
    const item = order.items.find((line) => line._id.toString() === itemId);
    if (!item) return NextResponse.json({ error: "Kitchen item not found." }, { status: 404 });
    const current = item.kitchenStatus ?? "pending";
    const next = parsed.data.status;
    if (!canTransitionKitchenItem(current, next)) {
      return NextResponse.json({ error: "This item has already changed. Refresh the kitchen queue." }, { status: 409 });
    }

    const updated = await Order.updateOne(
      { _id: orderId, tenantId, branchId, status: { $in: ["accepted", "preparing"] }, items: { $elemMatch: { _id: new mongoose.Types.ObjectId(itemId), kitchenStatus: current } } },
      { $set: { "items.$.kitchenStatus": next, status: next === "preparing" ? "preparing" : order.status, statusUpdatedAt: new Date() } },
    );
    if (!updated.modifiedCount) return NextResponse.json({ error: "This item changed just now. Refresh and try again." }, { status: 409 });

    const refreshed = await Order.findOne({ _id: orderId, tenantId, branchId }).select("items.kitchenStatus status").lean() as {
      status: string; items: Array<{ kitchenStatus?: string }>;
    } | null;
    if (refreshed && refreshed.items.length > 0 && refreshed.items.every((line) => (line.kitchenStatus ?? "pending") === "ready")) {
      await Order.updateOne(
        { _id: orderId, tenantId, branchId, status: "preparing" },
        { $set: { status: "ready", statusUpdatedAt: new Date() } },
      );
    }
    return NextResponse.json({ success: true, status: next });
  } catch (error) {
    logServerError("kitchen.item.status.update.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/kitchen/orders/:orderId/items/:itemId", method: "PATCH" });
    return NextResponse.json({ error: "Unable to update kitchen item status." }, { status: 500 });
  }
}
