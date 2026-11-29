import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { auth } from "../../../../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { canAccessKitchenDisplay } from "@/lib/kitchen-queue";
import { Order } from "@/models/order";
import { logServerError } from "@/lib/server-logger";

export const runtime = "nodejs";
export const maxDuration = 60;

type Context = { params: Promise<{ tenantId: string; branchId: string }> };

export async function GET(request: Request, { params }: Context) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId, branchId } = await params;
    if (!mongoose.isValidObjectId(tenantId) || !mongoose.isValidObjectId(branchId)) {
      return NextResponse.json({ error: "Invalid branch reference." }, { status: 400 });
    }
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId, branchId);
    if (!access || !canAccessKitchenDisplay(access.membership.role)) {
      return NextResponse.json({ error: "Kitchen display access required." }, { status: 403 });
    }
    await connectToDatabase();
    const changeStream = Order.watch([
      { $match: {
        operationType: { $in: ["insert", "update", "replace"] },
        "fullDocument.tenantId": new mongoose.Types.ObjectId(tenantId),
        "fullDocument.branchId": new mongoose.Types.ObjectId(branchId),
      } },
    ], { fullDocument: "updateLookup" });

    const encoder = new TextEncoder();
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let closed = false;
    let controllerRef: ReadableStreamDefaultController<Uint8Array> | undefined;
    const close = async () => {
      if (closed) return;
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      try { await changeStream.close(); } catch { /* stream already closed */ }
      try { controllerRef?.close(); } catch { /* client already disconnected */ }
    };
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controllerRef = controller;
        const send = (event: string, data: unknown) => {
          if (closed) return;
          try { controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); }
          catch { void close(); }
        };
        changeStream.on("change", () => send("refresh", { at: new Date().toISOString() }));
        changeStream.on("error", () => {
          send("unavailable", { message: "Live updates are temporarily unavailable." });
          void close();
        });
        heartbeat = setInterval(() => send("ping", { at: new Date().toISOString() }), 20000);
        request.signal.addEventListener("abort", () => { void close(); }, { once: true });
        send("ready", { branchId });
      },
      cancel() { void close(); },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    logServerError("kitchen.events.stream.failed", error, { route: "/api/tenants/:tenantId/branches/:branchId/kitchen/events", method: "GET" });
    return NextResponse.json({ error: "Live kitchen updates are unavailable." }, { status: 503 });
  }
}
