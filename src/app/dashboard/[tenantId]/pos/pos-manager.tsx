"use client";
import { useCallback, useEffect, useMemo, useState } from "react";

type Branch = { id: string; name: string };
type Session = { id: string; tableName: string; section: string; openedAt: string };
type Payment = { method: string; amountPoisha: number; receivedPoisha: number; changePoisha: number; reference: string; createdAt: string };
type Line = { orderNumber: string; name: string; quantity: number; unitPricePoisha: number; lineTotalPoisha: number; modifiers: string[] };
type Check = {
  _id: string; status: "open" | "paid" | "void"; currency: string; tableName: string; lines: Line[];
  subtotalPoisha: number; serviceChargePoisha: number; vatPoisha: number; discountPoisha: number;
  totalPoisha: number; paidPoisha: number; payments: Payment[]; createdAt: string; paidAt?: string;
};
const money = (poisha: number, currency = "BDT") => new Intl.NumberFormat("en-BD", { style: "currency", currency }).format(poisha / 100);
const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function PosManager({ tenantId, role, branches }: { tenantId: string; role: string; branches: Branch[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [check, setCheck] = useState<Check | null>(null);
  const [discountType, setDiscountType] = useState("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [method, setMethod] = useState("cash");
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [reference, setReference] = useState("");
  const [pendingPaymentKey, setPendingPaymentKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const base = `/api/tenants/${tenantId}/branches/${branchId}/pos/checks`;
  const outstanding = check ? Math.max(0, check.totalPoisha - check.paidPoisha) : 0;

  const loadSessions = useCallback(async () => {
    if (!branchId) return;
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/sessions`, { cache: "no-store" });
      const data = await response.json() as { error?: string; sessions?: Session[] };
      if (!response.ok) throw new Error(data.error ?? "Unable to load open tables.");
      setSessions(data.sessions ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load open tables."); }
  }, [branchId, tenantId]);
  useEffect(() => { void Promise.resolve().then(loadSessions); }, [loadSessions]);

  async function createCheck() {
    if (!sessionId) { setError("Choose an open table first."); return; }
    setBusy(true); setError(""); setNotice(""); setCheck(null);
    try {
      const response = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId, discount: { type: discountType, value: Number(discountValue) } }) });
      const data = await response.json() as { error?: string; check?: Check };
      if (!response.ok || !data.check) throw new Error(data.error ?? "Unable to create the bill.");
      setCheck(data.check); setAmount(((data.check.totalPoisha - data.check.paidPoisha) / 100).toFixed(2));
      setReceived(((data.check.totalPoisha - data.check.paidPoisha) / 100).toFixed(2));
      setNotice("Table check is ready.");
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to create the bill."); }
    finally { setBusy(false); }
  }
  async function collectPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!check) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const storageKey = `pos-payment:${check._id}`;
      const idempotencyKey = pendingPaymentKey || sessionStorage.getItem(storageKey) || crypto.randomUUID();
      sessionStorage.setItem(storageKey, idempotencyKey);
      setPendingPaymentKey(idempotencyKey);
      const response = await fetch(`${base}/${check._id}/payments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey, method, amount: Number(amount), received: Number(received),
          reference,
        }),
      });
      const data = await response.json() as { error?: string; check?: Check };
      if (!response.ok || !data.check) throw new Error(data.error ?? "Unable to collect payment.");
      setCheck(data.check);
      setAmount(((data.check.totalPoisha - data.check.paidPoisha) / 100).toFixed(2));
      setReceived(((data.check.totalPoisha - data.check.paidPoisha) / 100).toFixed(2));
      setReference("");
      sessionStorage.removeItem(storageKey);
      setPendingPaymentKey("");
      setNotice(data.check.status === "paid" ? "Bill fully paid." : "Payment recorded. Remaining balance updated.");
      await loadSessions();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to collect payment."); }
    finally { setBusy(false); }
  }
  const groupedLines = useMemo(() => check?.lines ?? [], [check]);
  if (!branches.length) return <section className="setup-panel"><p>No active branch is assigned to your account.</p></section>;

  return <div className="setup-manager">
    <section className="setup-panel">
      <label className="menu-branch-label">Branch<select value={branchId} onChange={(event) => { setBranchId(event.target.value); setCheck(null); setSessionId(""); }}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <label>Open table<select value={sessionId} onChange={(event) => { setSessionId(event.target.value); setCheck(null); }}><option value="">Select a table session</option>{sessions.map((item) => <option key={item.id} value={item.id}>{item.tableName}{item.section ? ` · ${item.section}` : ""} · ${dateLabel(item.openedAt)}</option>)}</select></label>
      <div className="setup-form">
        <label>Discount type<select value={discountType} onChange={(event) => setDiscountType(event.target.value)} disabled={role === "cashier"}><option value="none">No discount</option><option value="fixed">Fixed amount (৳)</option><option value="percent">Percentage (%)</option></select></label>
        <label>Discount value<input type="number" min="0" max={discountType === "percent" ? "100" : "1000000"} step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} disabled={discountType === "none" || role === "cashier"} /></label>
      </div>
      <button type="button" onClick={() => void createCheck()} disabled={busy || !sessionId}>{busy ? "Please wait…" : "Create / open bill"}</button>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    {check && <section className="setup-panel" id="printable-receipt">
      <div className="setup-panel-heading"><div><h2>{check.tableName} · Bill</h2><p className="muted">{branches.find((item) => item.id === branchId)?.name ?? "Restaurant"} · Check #{check._id.slice(-8)} · {dateLabel(check.createdAt)}</p></div><span className="status-pill">{check.status}</span></div>
      <div className="menu-item-list">{groupedLines.map((line, index) => <article className="menu-item-row" key={`${line.orderNumber}-${index}`}><div><strong>{line.quantity} × {line.name}</strong><p className="muted">{line.orderNumber}{line.modifiers.length ? ` · ${line.modifiers.join(", ")}` : ""}</p></div><strong>{money(line.lineTotalPoisha, check.currency)}</strong></article>)}</div>
      <div className="bill-totals"><p>Subtotal <strong>{money(check.subtotalPoisha, check.currency)}</strong></p><p>Service charge <strong>{money(check.serviceChargePoisha, check.currency)}</strong></p><p>VAT <strong>{money(check.vatPoisha, check.currency)}</strong></p><p>Discount <strong>−{money(check.discountPoisha, check.currency)}</strong></p><p>Total <strong>{money(check.totalPoisha, check.currency)}</strong></p><p>Paid <strong>{money(check.paidPoisha, check.currency)}</strong></p><p>Balance <strong>{money(outstanding, check.currency)}</strong></p></div>
      {check.payments.length > 0 && <><h3>Payments</h3><ul>{check.payments.map((payment, index) => <li key={index}>{payment.method.toUpperCase()} · {money(payment.amountPoisha, check.currency)} · Received {money(payment.receivedPoisha, check.currency)}{payment.changePoisha ? ` · Change ${money(payment.changePoisha, check.currency)}` : ""}</li>)}</ul></>}
      {check.status === "open" && <form className="setup-form" onSubmit={collectPayment}>
        <h3>Collect payment</h3>
        <label>Payment method<select value={method} onChange={(event) => { setMethod(event.target.value); if (event.target.value !== "cash") setReceived(amount); }}><option value="cash">Cash</option><option value="card">Card</option><option value="manual">Manual / bank transfer</option><option value="bkash">bKash (manual)</option><option value="nagad">Nagad (manual)</option><option value="rocket">Rocket (manual)</option></select></label>
        <label>Amount to collect (৳)<input type="number" min="0.01" step="0.01" max={(outstanding / 100).toFixed(2)} required value={amount} onChange={(event) => { setAmount(event.target.value); if (method !== "cash") setReceived(event.target.value); }} /></label>
        <label>Cash received (৳)<input type="number" min="0.01" step="0.01" required value={received} onChange={(event) => setReceived(event.target.value)} disabled={method !== "cash"} /></label>
        <label>Reference (optional)<input maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Transaction / receipt reference" /></label>
        <button type="submit" disabled={busy || outstanding <= 0}>{busy ? "Recording…" : "Record payment"}</button>
      </form>}
      {check.status === "paid" && <p className="form-success">Paid in full · {check.paidAt ? dateLabel(check.paidAt) : "Settlement complete"}</p>}
      <button type="button" className="button-secondary no-print" onClick={() => window.print()}>Print receipt</button>
    </section>}
    <style jsx global>{`@media print { body * { visibility: hidden; } #printable-receipt, #printable-receipt * { visibility: visible; } #printable-receipt { position: absolute; inset: 0; width: 100%; box-shadow: none; border: 0; } .no-print { display: none !important; } }`}</style>
  </div>;
}
