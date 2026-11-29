"use client";

import { useEffect, useState } from "react";

type ConfigState = { configured: boolean; config?: { sandbox: boolean; enabled: boolean } | null };

export default function PaymentGatewayManager({ tenantId }: { tenantId: string }) {
  const [storeId, setStoreId] = useState("");
  const [storePassword, setStorePassword] = useState("");
  const [sandbox, setSandbox] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/tenants/${tenantId}/payment-gateways/sslcommerz`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json() as ConfigState & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "Unable to load payment settings.");
        if (!active) return;
        setConfigured(data.configured);
        setSandbox(data.config?.sandbox ?? true);
        setEnabled(data.config?.enabled ?? false);
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Unable to load payment settings."); });
    return () => { active = false; };
  }, [tenantId]);

  async function save() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/payment-gateways/sslcommerz`, {
        method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, storePassword, sandbox, enabled }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to save payment settings.");
      setConfigured(true); setStoreId(""); setStorePassword("");
      setMessage("SSLCommerz settings saved. Secret values are not shown again.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save payment settings."); }
    finally { setBusy(false); }
  }

  return <section className="setup-panel" style={{ maxWidth: 640 }}>
    <h2>SSLCommerz hosted checkout</h2>
    <p className="muted">{configured ? "A merchant account is configured. Enter credentials again only when rotating them." : "Enter the Store ID and Store Password supplied by SSLCommerz."}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {message && <p className="form-success" role="status">{message}</p>}
    <div className="pos-form-grid">
      <label>Store ID<input autoComplete="off" value={storeId} onChange={(event) => setStoreId(event.target.value)} maxLength={30} /></label>
      <label>Store password<input type="password" autoComplete="new-password" value={storePassword} onChange={(event) => setStorePassword(event.target.value)} maxLength={100} /></label>
      <label><input type="checkbox" checked={sandbox} onChange={(event) => setSandbox(event.target.checked)} /> Use sandbox environment</label>
      <label><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Enable online checkout</label>
    </div>
    <button type="button" className="button-secondary pos-primary" disabled={busy || !storeId.trim() || !storePassword} onClick={() => void save()}>{busy ? "Saving…" : "Save payment settings"}</button>
    <p className="muted">Before saving, set PAYMENT_ENCRYPTION_KEY on the server to a unique 64-character hexadecimal value. Keep it stable and secret.</p>
  </section>;
}
