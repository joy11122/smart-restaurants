 "use client";
import { useState } from "react";

type Props = { tenantId: string; status: string };
export function TenantAdminControls({ tenantId, status }: Props) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  async function run(action: "approve" | "suspend" | "reactivate") {
    if (action === "suspend" && reason.trim().length < 5) { setMessage("Enter a reason (at least 5 characters)."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/platform-admin/tenants", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, tenantId, ...(action === "suspend" ? { reason } : {}) }),
      });
      const data = await response.json() as { error?: string; tenant?: { status: string } };
      if (!response.ok) throw new Error(data.error ?? "Action failed.");
      setMessage(`Updated: ${data.tenant?.status ?? "success"}`);
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Action failed."); }
    finally { setBusy(false); }
  }
  return <div className="admin-actions">
    {(status === "pending_review" || status === "trialing") && <button type="button" disabled={busy} onClick={() => void run("approve")}>Approve</button>}
    {status !== "suspended" && <><input aria-label="Suspension reason" value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Reason to suspend" /><button type="button" className="button-secondary" disabled={busy} onClick={() => void run("suspend")}>Suspend</button></>}
    {status === "suspended" && <button type="button" disabled={busy} onClick={() => void run("reactivate")}>Reactivate</button>}
    {message && <p role="status" className="muted">{message}</p>}
  </div>;
}
