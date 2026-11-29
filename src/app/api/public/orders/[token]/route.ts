import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { checkRateLimit } from "@/lib/rate-limit";
import { getPublicTableByToken } from "@/lib/public-table";
import { calculateOrderTotals } from "@/lib/order-pricing";
import { connectToDatabase } from "@/lib/db";
import { MenuItem } from "@/models/menu-item";
import { MenuCategory } from "@/models/menu-category";
import { Order } from "@/models/order";
import { TableSession } from "@/models/table-session";
import { RestaurantTable } from "@/models/restaurant-table";
import { createQrOrderSchema } from "@/validations/order";
import { logServerError } from "@/lib/server-logger";
import { recordGuestOrder } from "@/lib/guest-customer";

export const runtime = "nodejs";

type SelectedModifier = { groupId: string; groupName: string; optionId: string; optionName: string; price: number };

async function markTableOccupied(context: Awaited<ReturnType<typeof getPublicTableByToken>>) {
  if (!context) return;
  await RestaurantTable.updateOne(
    { _id: context.table._id, tenantId: context.table.tenantId, branchId: context.table.branchId, status: "available" },
    { $set: { status: "occupied" } },
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const { token } = await params;
    const context = await getPublicTableByToken(token);
    if (!context) return NextResponse.json({ error: "This table QR code is invalid or unavailable." }, { status: 404 });
    const limited = await checkRateLimit("qr-order:" + context.table._id.toString(), 12, 60_000);
    if (!limited.allowed) return NextResponse.json({ error: "Too many order attempts. Please wait and try again." }, { status: 429 });
    const parsed = createQrOrderSchema.safeParse(await request.json() as unknown);
    if (!parsed.success) return NextResponse.json({ error: "Please check your order details.", issues: parsed.error.flatten() }, { status: 400 });
    await connectToDatabase();

    const existing = await Order.findOne({ tenantId: context.table.tenantId, branchId: context.table.branchId, tableId: context.table._id, idempotencyKey: parsed.data.idempotencyKey }).lean() as { _id: mongoose.Types.ObjectId; customerId?: mongoose.Types.ObjectId | null; orderNumber: string; status: string; subtotal: number; serviceCharge: number; vat: number; total: number; currency: string } | null;
    if (existing) {
      if (!existing.customerId && parsed.data.guest) {
        try {
          const customerId = await recordGuestOrder(context.table.tenantId as mongoose.Types.ObjectId, parsed.data.guest, existing.total);
          if (customerId) await Order.updateOne({ _id: existing._id, tenantId: context.table.tenantId }, { $set: { customerId } });
        } catch (customerError) {
          logServerError("guest_customer.capture.failed", customerError, { route: "/api/public/orders/:token", method: "POST" });
        }
      }
      await markTableOccupied(context);
      return NextResponse.json({ order: { id: existing._id.toString(), orderNumber: existing.orderNumber, status: existing.status, subtotal: existing.subtotal, serviceCharge: existing.serviceCharge, vat: existing.vat, total: existing.total, currency: existing.currency }, replayed: true });
    }

    const ids = parsed.data.items.map((line) => new mongoose.Types.ObjectId(line.itemId));
    const menuItems = await MenuItem.find({
      _id: { $in: ids }, tenantId: context.table.tenantId, branchId: context.table.branchId, isAvailable: true,
    });
    if (menuItems.length !== parsed.data.items.length) return NextResponse.json({ error: "One or more items are no longer available. Refresh the menu." }, { status: 409 });
    const categoryIds = [...new Set(menuItems.map((item) => item.categoryId.toString()))];
    const activeCategoryCount = await MenuCategory.countDocuments({ _id: { $in: categoryIds }, tenantId: context.table.tenantId, branchId: context.table.branchId, isActive: true });
    if (activeCategoryCount !== categoryIds.length) return NextResponse.json({ error: "One or more menu categories are no longer available. Refresh the menu." }, { status: 409 });

    const orderLines: Array<{ itemId: mongoose.Types.ObjectId; name: string; quantity: number; unitPrice: number; modifiers: SelectedModifier[]; lineTotal: number; kitchenStation: string; kitchenStatus: "pending" }> = [];
    for (const requested of parsed.data.items) {
      const item = menuItems.find((candidate: { _id: mongoose.Types.ObjectId }) => candidate._id.toString() === requested.itemId);
      if (!item) return NextResponse.json({ error: "A selected item could not be found." }, { status: 409 });
      const requestedGroups = requested.modifiers;
      if (new Set(requestedGroups.map((group) => group.groupId)).size !== requestedGroups.length) {
        return NextResponse.json({ error: "Duplicate modifier groups are not allowed." }, { status: 400 });
      }
      const selected: SelectedModifier[] = [];
      for (const group of item.modifierGroups) {
        const submitted = requestedGroups.find((entry) => entry.groupId === group._id.toString());
        const optionIds = submitted?.optionIds ?? [];
        const minimum = group.required ? Math.max(1, group.minSelections) : group.minSelections;
        if (new Set(optionIds).size !== optionIds.length || optionIds.length < minimum || optionIds.length > group.maxSelections) {
          return NextResponse.json({ error: "Please choose valid options for " + group.name.en + "." }, { status: 400 });
        }
        for (const optionId of optionIds) {
          const option = group.options.find((candidate: { _id: mongoose.Types.ObjectId; isAvailable: boolean; name: { en: string }; price: number }) => candidate._id.toString() === optionId && candidate.isAvailable);
          if (!option) return NextResponse.json({ error: "A selected modifier is unavailable. Refresh the menu." }, { status: 409 });
          selected.push({ groupId: group._id.toString(), groupName: group.name.en, optionId: option._id.toString(), optionName: option.name.en, price: option.price });
        }
      }
      if (requestedGroups.some((entry) => !item.modifierGroups.some((group: { _id: mongoose.Types.ObjectId }) => group._id.toString() === entry.groupId))) {
        return NextResponse.json({ error: "An invalid modifier group was selected." }, { status: 400 });
      }
      const unitPrice = item.price + selected.reduce((sum, option) => sum + option.price, 0);
      const lineTotal = Math.round(unitPrice * requested.quantity * 100) / 100;
      orderLines.push({ itemId: item._id, name: item.name.en, quantity: requested.quantity, unitPrice, modifiers: selected, lineTotal, kitchenStation: item.kitchenStation || "General", kitchenStatus: "pending" });
    }

    let tableSession = await TableSession.findOne({ tableId: context.table._id, status: "open" });
    if (!tableSession) {
      try {
        tableSession = await TableSession.create({ tenantId: context.table.tenantId, branchId: context.table.branchId, tableId: context.table._id });
      } catch (error) {
        if (!(typeof error === "object" && error !== null && "code" in error && error.code === 11000)) throw error;
        tableSession = await TableSession.findOne({ tableId: context.table._id, status: "open" });
        if (!tableSession) throw error;
      }
    }
    if (!tableSession) return NextResponse.json({ error: "Unable to open a table session." }, { status: 409 });
    const reservedSession = await TableSession.findOneAndUpdate(
      { _id: tableSession._id, tenantId: context.table.tenantId, branchId: context.table.branchId, status: "open", paymentStatus: { $in: ["open", null] }, settledAmount: { $in: [0, null] }, billTotal: { $in: [0, null] }, discountType: { $in: ["none", null] }, discountUpdatedAt: { $in: [null] } },
      { $inc: { posVersion: 1 } },
      { new: true },
    );
    if (!reservedSession) return NextResponse.json({ error: "Checkout has started for this table. Please ask the staff for assistance." }, { status: 409 });

    const subtotal = orderLines.reduce((sum, line) => sum + line.lineTotal, 0);
    const totals = calculateOrderTotals(subtotal, context.branch.serviceChargePercent, context.branch.vatPercent);
    const orderNumber = "QR-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    try {
      const order = await Order.create({
        tenantId: context.table.tenantId, branchId: context.table.branchId, tableId: context.table._id,
        tableSessionId: tableSession._id, orderNumber, idempotencyKey: parsed.data.idempotencyKey,
        items: orderLines, note: parsed.data.note, ...totals, currency: context.tenant.currency,
      });
      if (parsed.data.guest) {
        try {
          const customerId = await recordGuestOrder(context.table.tenantId as mongoose.Types.ObjectId, parsed.data.guest, order.total);
          if (customerId) await Order.updateOne({ _id: order._id, tenantId: context.table.tenantId }, { $set: { customerId } });
        } catch (customerError) {
          logServerError("guest_customer.capture.failed", customerError, { route: "/api/public/orders/:token", method: "POST" });
        }
      }
      await markTableOccupied(context);
      return NextResponse.json({ order: { id: order._id.toString(), orderNumber: order.orderNumber, status: order.status, ...totals, currency: order.currency }, replayed: false }, { status: 201 });
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        const replay = await Order.findOne({ tenantId: context.table.tenantId, branchId: context.table.branchId, tableId: context.table._id, idempotencyKey: parsed.data.idempotencyKey }).lean() as { _id: mongoose.Types.ObjectId; orderNumber: string; status: string; subtotal: number; serviceCharge: number; vat: number; total: number; currency: string } | null;
        if (replay) {
          await markTableOccupied(context);
          return NextResponse.json({ order: { id: replay._id.toString(), orderNumber: replay.orderNumber, status: replay.status, subtotal: replay.subtotal, serviceCharge: replay.serviceCharge, vat: replay.vat, total: replay.total, currency: replay.currency }, replayed: true });
        }
      }
      throw error;
    }
  } catch (error) {
    logServerError("qr_order.create.failed", error, {
      route: "/api/public/orders/:token",
      method: "POST",
    });
    return NextResponse.json({ error: "Unable to place your order. Please try again." }, { status: 500 });
  }
}
