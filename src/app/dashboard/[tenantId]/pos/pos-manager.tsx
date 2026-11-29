"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type Branch = { id: string; name: string };
type OrderLine = { name: string; quantity: number; unitPrice: number; lineTotal: number; modifiers: Array<{ optionName: string; price: number }> };
type Order = { _id: string; orderNumber: string; status: string; items: OrderLine[]; note: string; subtotal: number; serviceCharge: number; vat: number; total: number; currency: string; createdAt: string };
type Payment = { _id?: string; id?: string; method: string; amount: number; cashReceived?: number | null; change: number; reference: string; receivedAt: string };
type Check = {
  id: string; tableId: string; tableName: string; section: string; openedAt: string;
  orders: Order[]; payments: Payment[]; subtotal: number; discountType: "none" | "fixed" | "percent";
  discountValue: number; discountAmount: number; discountReason: string;
  serviceCharge: number; vat: number; total: number; settledAmount: number; due: number;
  paymentStatus: "open" | "partial" | "paid"; posVersion: number;
};
type BranchDetails = { name: string; address: string; city: string; phone: string; receiptFooter: string };
type Payload = { error?: string; checks?: Check[]; branch?: BranchDetails };

const money = (amount: number, currency = "BDT") => `${currency} ${amount.toFixed(2)}`;
const dateLabel = (value: string) => new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
const paymentLabels: Record<string, string> = { cash: "Cash", card: "Card", mobile_money: "Mobile money", bank_transfer: "Bank transfer", other: "Other", online: "Online" };

export default function POSManager({ tenantId, branches }: { tenantId: string; branches: Branch[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [checks, setChecks] = useState<Check[]>([]);
  const [branchDetails, setBranchDetails] = useState<BranchDetails | null>(null);
  const [selectedId, setSelectedId] = useState("");
  const selectedIdRef = useRef("");
  const [discountType, setDiscountType] = useState<"none" | "fixed" | "percent">("none");
  const [discountValue, setDiscountValue] = useState("0");
  const [discountReason, setDiscountReason] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [cashReceived, setCashReceived] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    if (!branchId) return;
    setError("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/pos/checks`, { cache: "no-store" });
      const data = await response.json() as Payload;
      if (!response.ok) throw new Error(data.error ?? "Unable to load POS checks.");
      const nextChecks = data.checks ?? [];
      setChecks(nextChecks);
      setBranchDetails(data.branch ?? null);
      const activeCheck = nextChecks.find((check) => check.id === selectedIdRef.current) ?? nextChecks[0];
      selectedIdRef.current = activeCheck?.id ?? "";
      setSelectedId(activeCheck?.id ?? "");
      if (activeCheck) {
        setDiscountType(activeCheck.discountType);
        setDiscountValue(String(activeCheck.discountValue));
        setDiscountReason(activeCheck.discountReason);
        setPaymentAmount(activeCheck.due.toFixed(2));
        setCashReceived(activeCheck.due.toFixed(2));
        setPaymentReference("");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load POS checks."); }
  }, [branchId, tenantId]);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);
  const selected = useMemo(() => checks.find((check) => check.id === selectedId) ?? null, [checks, selectedId]);


  async function saveDiscount() {
    if (!selected) return;
    setBusy("discount"); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/pos/checks/${selected.id}/discount`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discountType, discountValue: Number(discountValue), discountReason }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to apply discount.");
      setNotice("Discount saved. The check total has been recalculated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to apply discount."); }
    finally { setBusy(""); }
  }

  async function startOnlinePayment() {
    if (!selected) return;
    setBusy("online"); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/pos/checks/${selected.id}/online-payment`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey: (() => { const key = "pos-online-payment:" + selected.id; let value = ""; try { value = sessionStorage.getItem(key) ?? ""; } catch { /* unavailable */ } if (!value) { value = crypto.randomUUID(); try { sessionStorage.setItem(key, value); } catch { /* unavailable */ } } return value; })() }),
      });
      const data = await response.json() as { error?: string; checkoutUrl?: string };
      if (!response.ok || !data.checkoutUrl) throw new Error(data.error ?? "Unable to start online checkout.");
      try { sessionStorage.removeItem("pos-online-payment:" + selected.id); } catch { /* unavailable */ }
      window.location.assign(data.checkoutUrl);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to start online checkout."); }
    finally { setBusy(""); }
  }

  async function recordPayment() {
    if (!selected) return;
    setBusy("payment"); setError(""); setNotice("");
    try {
      const storageKey = "pos-payment:" + selected.id;
      let idempotencyKey = "";
      try { idempotencyKey = sessionStorage.getItem(storageKey) ?? ""; } catch { /* storage may be unavailable */ }
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        try { sessionStorage.setItem(storageKey, idempotencyKey); } catch { /* request still works for this attempt */ }
      }
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/pos/checks/${selected.id}/payments`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey, method: paymentMethod,
          amount: Number(paymentAmount),
          ...(paymentMethod === "cash" ? { cashReceived: Number(cashReceived) } : {}),
          reference: paymentReference,
        }),
      });
      const data = await response.json() as { error?: string; paymentStatus?: string; due?: number };
      if (!response.ok) throw new Error(data.error ?? "Unable to record payment.");
      try { sessionStorage.removeItem(storageKey); } catch { /* ignore unavailable storage */ }
      setNotice(data.paymentStatus === "paid" ? "Payment complete. The check is fully settled." : "Payment recorded. Remaining balance updated.");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to record payment."); }
    finally { setBusy(""); }
  }

  const currency = selected?.orders[0]?.currency ?? "BDT";
  if (!branches.length) return <section className="setup-panel"><p>No active branch is assigned to your account.</p></section>;

  return <div className="pos-manager">
    <section className="setup-panel pos-toolbar">
      <label className="menu-branch-label">Branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)}>{branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <button type="button" className="button-secondary" onClick={() => void load()} disabled={!!busy}>Refresh checks</button>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <div className="pos-layout">
      <section className="setup-panel pos-check-list">
        <div className="setup-panel-heading"><div><h2>Open table checks</h2><p className="muted">{checks.length} active sessions</p></div></div>
        {checks.length ? checks.map((check) => <button type="button" key={check.id} className={selectedId === check.id ? "pos-check-button pos-check-selected" : "pos-check-button"} onClick={() => { selectedIdRef.current = check.id; setSelectedId(check.id); setDiscountType(check.discountType); setDiscountValue(String(check.discountValue)); setDiscountReason(check.discountReason); setPaymentAmount(check.due.toFixed(2)); setCashReceived(check.due.toFixed(2)); setPaymentReference(""); }}>
          <span><strong>{check.tableName}</strong><small>{check.section || "Main"} · {check.orders.length} orders</small></span>
          <span className="pos-check-amount">{money(check.due)}<small>{check.paymentStatus === "paid" ? "Paid" : check.paymentStatus === "partial" ? "Partially paid" : "Unpaid"}</small></span>
        </button>) : <p className="muted">No open table sessions. New QR orders will appear here.</p>}
      </section>

      {selected ? <section className="setup-panel pos-check-detail">
        <div className="pos-screen-controls">
          <div><p className="eyebrow">TABLE CHECK</p><h2>{selected.tableName}</h2><p className="muted">{selected.section} · Opened {dateLabel(selected.openedAt)}</p></div>
          <button type="button" className="button-secondary" onClick={() => window.print()}>Print receipt</button>
        </div>
        <div className="pos-receipt" id="pos-receipt">
          <header className="pos-receipt-header">
            <h2>{branchDetails?.name ?? "Restaurant"}</h2>
            <p>{branchDetails?.address}{branchDetails?.city ? `, ${branchDetails.city}` : ""}</p>
            {branchDetails?.phone && <p>{branchDetails.phone}</p>}
            <strong>PAYMENT RECEIPT</strong>
            <p>{selected.tableName} · {dateLabel(selected.openedAt)}</p>
          </header>
          {selected.orders.map((order) => <section className="pos-receipt-order" key={order._id}>
            <div className="pos-receipt-order-title"><strong>{order.orderNumber}</strong><small>{dateLabel(order.createdAt)}</small></div>
            {order.items.map((line, index) => <div className="pos-receipt-line" key={`${order._id}-${index}`}>
              <span>{line.quantity} × {line.name}{line.modifiers.length ? <small>{line.modifiers.map((modifier) => modifier.optionName).join(", ")}</small> : null}</span><strong>{money(line.lineTotal, order.currency)}</strong>
            </div>)}
          </section>)}
          <div className="pos-receipt-totals">
            <div><span>Subtotal</span><strong>{money(selected.subtotal, currency)}</strong></div>
            <div><span>Discount {selected.discountType === "percent" ? `(${selected.discountValue}%)` : ""}</span><strong>−{money(selected.discountAmount, currency)}</strong></div>
            <div><span>Service charge</span><strong>{money(selected.serviceCharge, currency)}</strong></div>
            <div><span>VAT</span><strong>{money(selected.vat, currency)}</strong></div>
            <div className="pos-receipt-grand"><span>Total</span><strong>{money(selected.total, currency)}</strong></div>
            <div><span>Paid</span><strong>{money(selected.settledAmount, currency)}</strong></div>
            <div className="pos-receipt-due"><span>Balance due</span><strong>{money(selected.due, currency)}</strong></div>
          </div>
          {selected.payments.length > 0 && <section className="pos-receipt-payments"><strong>Payments</strong>{selected.payments.map((payment, index) => <div key={payment._id ?? payment.id ?? index}><span>{paymentLabels[payment.method] ?? payment.method} · {dateLabel(payment.receivedAt)}</span><strong>{money(payment.amount, currency)}</strong>{payment.change > 0 && <small>Cash received {money(payment.cashReceived ?? 0, currency)} · Change {money(payment.change, currency)}</small>}</div>)}</section>}
          <footer className="pos-receipt-footer">{branchDetails?.receiptFooter || "Thank you for dining with us."}<small>Printed {new Date().toLocaleString()}</small></footer>
        </div>

        <section className="pos-controls">
          <h3>Discount</h3>
          <div className="pos-form-grid">
            <label>Discount type<select value={discountType} onChange={(event) => { const value = event.target.value as typeof discountType; setDiscountType(value); if (value === "none") setDiscountValue("0"); }} disabled={selected.settledAmount > 0}><option value="none">No discount</option><option value="fixed">Fixed amount</option><option value="percent">Percentage</option></select></label>
            <label>{discountType === "percent" ? "Discount (%)" : "Discount amount"}<input type="number" min="0" max={discountType === "percent" ? 100 : selected.subtotal} step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} disabled={discountType === "none" || selected.settledAmount > 0} /></label>
            <label className="pos-form-wide">Reason (optional)<input value={discountReason} maxLength={160} onChange={(event) => setDiscountReason(event.target.value)} disabled={selected.settledAmount > 0} placeholder="Manager-approved promotion" /></label>
          </div>
          <button type="button" className="button-secondary pos-primary" onClick={() => void saveDiscount()} disabled={!!busy || selected.settledAmount > 0}>{busy === "discount" ? "Saving…" : "Apply discount"}</button>
          {selected.settledAmount > 0 && <p className="muted">Discounts are locked after the first payment.</p>}
        </section>

        <section className="pos-controls">
          <h3>Take payment</h3>
          {selected.due > 0 ? <>
            <div className="pos-form-grid">
              <label>Payment method<select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value)}><option value="cash">Cash</option><option value="card">Card</option><option value="mobile_money">Mobile money</option><option value="bank_transfer">Bank transfer</option><option value="other">Other</option></select></label>
              <label>Amount to apply<input type="number" min="0.01" max={selected.due} step="0.01" value={paymentAmount} onChange={(event) => setPaymentAmount(event.target.value)} /></label>
              {paymentMethod === "cash" && <label>Cash received<input type="number" min={paymentAmount || "0"} step="0.01" value={cashReceived} onChange={(event) => setCashReceived(event.target.value)} /></label>}
              <label>Reference (optional)<input value={paymentReference} maxLength={100} onChange={(event) => setPaymentReference(event.target.value)} placeholder="Transaction / receipt reference" /></label>
            </div>
            {paymentMethod === "cash" && Number(cashReceived) >= Number(paymentAmount) && <p className="pos-change">Change due: {money(Number(cashReceived) - Number(paymentAmount), currency)}</p>}
            <button type="button" className="button-secondary pos-primary" onClick={() => void recordPayment()} disabled={!!busy || !Number.isFinite(Number(paymentAmount)) || Number(paymentAmount) <= 0 || Number(paymentAmount) > selected.due || (paymentMethod === "cash" && Number(cashReceived) < Number(paymentAmount))}>{busy === "payment" ? "Recording…" : "Record payment"}</button>
            <p className="muted">Split payments are supported: record each tender separately until the balance reaches zero.</p>
            <button type="button" className="button-secondary pos-primary" onClick={() => void startOnlinePayment()} disabled={!!busy || selected.due < 10 || selected.due > 500000}>{busy === "online" ? "Opening secure checkout…" : "Pay online (SSLCommerz)"}</button>
            <p className="muted">Online checkout supports BDT 10–500,000. Payment is added to the receipt only after server-side provider verification.</p>
          </> : <p className="form-success">This check is fully paid. Print the receipt for the guest.</p>}
        </section>
      </section> : <section className="setup-panel pos-empty"><h2>Select a table check</h2><p className="muted">Choose an open session to review its orders and collect payment.</p></section>}
    </div>
  </div>;
}
