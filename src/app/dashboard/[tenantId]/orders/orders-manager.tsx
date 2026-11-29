"use client";
import { useCallback, useEffect, useState } from "react";

type Branch = { id: string; name: string };
type Order = {
  _id: string; orderNumber: string; tableId: string; tableSessionId: string;
  status: "pending" | "accepted" | "preparing" | "ready" | "served" | "cancelled";
  items: Array<{ name: string; quantity: number; unitPrice: number; lineTotal: number; modifiers: Array<{ optionName: string }> }>;
  note: string; subtotal: number; serviceCharge: number; vat: number; total: number; currency: string; createdAt: string;
};
type TableSession = { id: string; tableId: string; tableName: string; section: string; openedAt: string };
const nextActions: Record<string, Array<{ status: Order["status"]; label: string }>> = {
  owner: [{ status: "accepted", label: "Accept" }, { status: "preparing", label: "Start preparing" }, { status: "ready", label: "Mark ready" }, { status: "served", label: "Mark served" }, { status: "cancelled", label: "Cancel" }],
  manager: [{ status: "accepted", label: "Accept" }, { status: "preparing", label: "Start preparing" }, { status: "ready", label: "Mark ready" }, { status: "served", label: "Mark served" }, { status: "cancelled", label: "Cancel" }],
  kitchen: [{ status: "preparing", label: "Start preparing" }, { status: "ready", label: "Mark ready" }],
  waiter: [{ status: "accepted", label: "Accept" }, { status: "served", label: "Mark served" }],
};
const allowed: Record<string, Record<string, Order["status"][]>> = {
  owner: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  manager: { pending: ["accepted", "cancelled"], accepted: ["preparing", "cancelled"], preparing: ["ready"], ready: ["served"] },
  kitchen: { accepted: ["preparing"], preparing: ["ready"] },
  waiter: { pending: ["accepted"], ready: ["served"] },
};
function dateLabel(value: string) { return new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }); }

export default function OrdersManager({ tenantId, role, branches }: { tenantId: string; role: string; branches: Branch[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [orders, setOrders] = useState<Order[]>([]);
  const [sessions, setSessions] = useState<TableSession[]>([]);
  const [filter, setFilter] = useState("active");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const canCloseSession = ["owner", "manager", "cashier"].includes(role);
  const load = useCallback(async () => {
    if (!branchId) return;
    setError("");
    try {
      const [orderResponse, sessionResponse] = await Promise.all([
        fetch(`/api/tenants/${tenantId}/branches/${branchId}/orders`, { cache: "no-store" }),
        fetch(`/api/tenants/${tenantId}/branches/${branchId}/sessions`, { cache: "no-store" }),
      ]);
      const [orderData, sessionData] = await Promise.all([orderResponse.json(), sessionResponse.json()]) as [{ error?: string; orders?: Order[] }, { error?: string; sessions?: TableSession[] }];
      if (!orderResponse.ok) throw new Error(orderData.error ?? "Unable to load orders.");
      if (!sessionResponse.ok) throw new Error(sessionData.error ?? "Unable to load table sessions.");
      setOrders(orderData.orders ?? []);
      setSessions(sessionData.sessions ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load branch operations."); }
  }, [branchId, tenantId]);
  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);

  async function updateOrder(order: Order, status: Order["status"]) {
    const key = `order:${order._id}`; setBusy(key); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/orders/${order._id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to update order.");
      setNotice(`${order.orderNumber} updated.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update order."); }
    finally { setBusy(""); }
  }
  async function closeSession(item: TableSession) {
    if (!window.confirm(`Close the session for ${item.tableName}? This is only allowed after every order is served or cancelled.`)) return;
    const key = `session:${item.id}`; setBusy(key); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/sessions/${item.id}`, { method: "PATCH" });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to close table session.");
      setNotice(`${item.tableName} session closed.`); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to close table session."); }
    finally { setBusy(""); }
  }
  const visibleOrders = orders.filter((order) => filter === "all" || (filter === "active" ? !["served", "cancelled"].includes(order.status) : order.status === filter));
  if (!branches.length) return <section className="setup-panel"><p>No active branch is assigned to your account.</p></section>;
  return <div className="setup-manager">
    <section className="setup-panel"><label className="menu-branch-label">Branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><button type="button" className="button-secondary" onClick={() => void load()} disabled={!!busy}>Refresh</button></section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    <section className="setup-panel"><div className="setup-panel-heading"><div><h2>Orders</h2><p className="muted">{orders.length} recent orders · newest first</p></div><label>Show<select value={filter} onChange={(event) => setFilter(event.target.value)}><option value="active">Active</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="preparing">Preparing</option><option value="ready">Ready</option><option value="served">Served</option><option value="cancelled">Cancelled</option><option value="all">All</option></select></label></div>
      {visibleOrders.length ? <div className="menu-item-list">{visibleOrders.map((order) => <article className="menu-item-row" key={order._id}><div className="order-card-content"><div className="setup-panel-heading"><div><strong>{order.orderNumber}</strong><p className="muted">{dateLabel(order.createdAt)} · Table {order.tableId.slice(-5)}</p></div><span className={order.status === "cancelled" ? "status-pill status-off" : "status-pill"}>{order.status}</span></div><ul className="menu-modifier-summary">{order.items.map((item, index) => <li key={`${order._id}-${index}`}>{item.quantity} × {item.name}{item.modifiers.length ? ` (${item.modifiers.map((modifier) => modifier.optionName).join(", ")})` : ""} — {order.currency} {item.lineTotal.toFixed(2)}</li>)}</ul>{order.note && <p><strong>Kitchen note:</strong> {order.note}</p>}<p><strong>Total:</strong> {order.currency} {order.total.toFixed(2)} <span className="muted"> (Subtotal {order.subtotal.toFixed(2)} · Service {order.serviceCharge.toFixed(2)} · VAT {order.vat.toFixed(2)})</span></p></div><div className="menu-item-actions">{(nextActions[role] ?? []).filter((action) => allowed[role]?.[order.status]?.includes(action.status)).map((action) => <button key={action.status} type="button" className="button-secondary" disabled={!!busy} onClick={() => void updateOrder(order, action.status)}>{busy === `order:${order._id}` ? "Saving…" : action.label}</button>)}</div></article>)}</div> : <p className="muted">No orders match this filter.</p>}
    </section>
    <section className="setup-panel"><div className="setup-panel-heading"><div><h2>Open table sessions</h2><p className="muted">Sessions stay open until all orders are served or cancelled.</p></div><span className="status-pill">{sessions.length} open</span></div>
      {sessions.length ? <div className="menu-item-list">{sessions.map((item) => <article className="menu-item-row" key={item.id}><div><strong>{item.tableName}</strong><p className="muted">{item.section} · Opened {dateLabel(item.openedAt)}</p></div>{canCloseSession && <button type="button" className="button-secondary" disabled={!!busy} onClick={() => void closeSession(item)}>{busy === `session:${item.id}` ? "Closing…" : "Close session"}</button>}</article>)}</div> : <p className="muted">No open table sessions.</p>}
    </section>
  </div>;
}
