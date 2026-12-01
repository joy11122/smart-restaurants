import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "../../../auth";
import { connectToDatabase } from "@/lib/db";
import { Membership } from "@/models/membership";
import { Tenant } from "@/models/tenant";
import ResponsiveNavbar from "@/components/responsive-navbar";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/sign-in");

  await connectToDatabase();
  const memberships = await Membership.find({
    userId: session.user.id,
    status: "active",
  }).lean();
  const tenants = await Tenant.find({
    _id: { $in: memberships.map((membership) => membership.tenantId) },
  })
    .select("name slug status")
    .lean();

  return (
    <main className="dashboard-shell">
      <ResponsiveNavbar
        brandHref="/"
        userName={session.user.name}
        userEmail={session.user.email}
        accountMenu={
          <>
            <Link href="/dashboard">Dashboard</Link>
            {session.user.platformRole === "admin" && (
              <Link href="/platform-admin">Platform admin</Link>
            )}
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/" });
              }}
            >
              <button className="navbar-cta" type="submit">
                Sign out
              </button>
            </form>
          </>
        }
      >
        <Link className="navbar-link" href="/dashboard">
          Dashboard
        </Link>
      </ResponsiveNavbar>

      <section className="dashboard-content">
        <p className="eyebrow">YOUR WORKSPACE</p>
        <h1>Welcome, {session.user.name ?? session.user.email}</h1>
        <p className="muted">
          Choose a restaurant workspace or create a new one.
        </p>

        <div className="workspace-grid">
          {tenants.map((tenant) => (
            <article className="workspace-card" key={String(tenant._id)}>
              <div className="workspace-card-top">
                <div className="workspace-card-heading">
                  <span className="workspace-card-kicker">RESTAURANT WORKSPACE</span>
                  <h2>{tenant.name}</h2>
                </div>
                <span className="status-pill">{tenant.status.replace("_", " ")}</span>
              </div>

              <div className="workspace-card-actions">
                <Link
                  className="workspace-action"
                  href={`/dashboard/${String(tenant._id)}`}
                >
                  Open Workspace <span aria-hidden="true">→</span>
                </Link>
                <Link
                  className="workspace-manage-action"
                  href={`/dashboard/${String(tenant._id)}/setup`}
                >
                  Manage restaurant
                </Link>
              </div>
            </article>
          ))}

          <Link href="/onboarding" className="workspace-card create-card">
            <span className="plus">＋</span>
            <h2>Create restaurant</h2>
            <p className="muted">
              Set up your restaurant and start a 14-day trial.
            </p>
          </Link>
        </div>
      </section>
    </main>
  );
}
