import { NextResponse } from "next/server";
import { auth } from "../../../../../../auth";
import { connectToDatabase } from "@/lib/db";
import { getAuthorizedTenantMembership } from "@/lib/tenant-access";
import { Customer } from "@/models/customer";
import { logServerError } from "@/lib/server-logger";

export async function GET(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access) return NextResponse.json({ error: "Restaurant access denied." }, { status: 403 });
    if (!["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Customer directory access required." }, { status: 403 });
    await connectToDatabase();

    const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80) ?? "";
    const filter: Record<string, unknown> = { tenantId };
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
      ];
    }
    const customers = await Customer.find(filter)
      .select("name phone email marketingConsent firstSeenAt lastSeenAt orderCount lifetimeOrderValue")
      .sort({ lastSeenAt: -1 })
      .limit(50)
      .lean();
    return NextResponse.json({
      customers: customers.map((customer) => ({
        id: String(customer._id),
        name: customer.name || "Guest",
        phone: customer.phone,
        email: customer.email,
        marketingConsent: customer.marketingConsent,
        firstSeenAt: customer.firstSeenAt.toISOString(),
        lastSeenAt: customer.lastSeenAt.toISOString(),
        orderCount: customer.orderCount,
        lifetimeOrderValue: customer.lifetimeOrderValue,
      })),
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    logServerError("customers.list.failed", error, { route: "/api/tenants/:tenantId/customers", method: "GET" });
    return NextResponse.json({ error: "Unable to load customers." }, { status: 500 });
  }
}


export async function PATCH(request: Request, { params }: { params: Promise<{ tenantId: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const { tenantId } = await params;
    const access = await getAuthorizedTenantMembership(session.user.id, tenantId);
    if (!access) return NextResponse.json({ error: "Restaurant access denied." }, { status: 403 });
    if (!["owner", "manager"].includes(access.membership.role)) return NextResponse.json({ error: "Customer directory access required." }, { status: 403 });
    const body = await request.json() as { customerId?: unknown; action?: unknown };
    if (typeof body.customerId !== "string" || !/^[a-f\\d]{24}$/i.test(body.customerId) || body.action !== "revoke_marketing_consent") {
      return NextResponse.json({ error: "Invalid customer consent request." }, { status: 400 });
    }
    await connectToDatabase();
    const result = await Customer.updateOne(
      { _id: body.customerId, tenantId },
      { $set: { marketingConsent: false, marketingConsentAt: null } },
    );
    if (!result.matchedCount) return NextResponse.json({ error: "Customer not found." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    logServerError("customers.consent.revoke.failed", error, { route: "/api/tenants/:tenantId/customers", method: "PATCH" });
    return NextResponse.json({ error: "Unable to update customer consent." }, { status: 500 });
  }
}
