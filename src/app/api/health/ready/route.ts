import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { isDatabaseReady } from "@/lib/readiness";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectToDatabase();
    const ready = isDatabaseReady(mongoose.connection.readyState);
    return NextResponse.json(
      { status: ready ? "ready" : "not_ready", service: "smart-restaurants" },
      { status: ready ? 200 : 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  } catch {
    return NextResponse.json(
      { status: "not_ready", service: "smart-restaurants" },
      { status: 503, headers: { "Cache-Control": "no-store, max-age=0" } },
    );
  }
}
