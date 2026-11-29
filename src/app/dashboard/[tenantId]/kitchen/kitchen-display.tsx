"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { OrderStatus } from "@/lib/order-workflow";
import { formatKitchenAge, getKitchenOrderAgeMinutes } from "@/lib/kitchen-queue";

type Branch = { id: string; name: string };
type KitchenOrder = {
  id: string;
  orderNumber: string;
  tableName: string;
  status: "pending" | "accepted" | "preparing";
  items: Array<{ name: string; quantity: number; modifiers: string[] }>;
  note: string;
  createdAt: string;
  statusUpdatedAt: string;
};
type QueueResponse = { orders?: KitchenOrder[]; error?: string };
const POLL_INTERVAL_MS = 5000;

export default function KitchenDisplay({ tenantId, role, branches }: { tenantId: string; role: string; branches: Branch[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [now, setNow] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [connected, setConnected] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const loading = useRef(false);
  const activeBranch = useRef(branchId);
  useEffect(() => { activeBranch.current = branchId; }, [branchId]);

  const load = useCallback(async () => {
    if (!branchId || loading.current || document.visibilityState === "hidden") return;
    loading.current = true;
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/kitchen/orders`, { cache: "no-store" });
      const data = await response.json() as QueueResponse;
      if (activeBranch.current !== branchId) return;
      if (!response.ok) throw new Error(data.error ?? "Unable to refresh kitchen orders.");
      setOrders(data.orders ?? []);
      setLastUpdated(new Date());
      setConnected(true);
      setError("");
    } catch (e) {
      if (activeBranch.current === branchId) {
        setConnected(false);
        setError(e instanceof Error ? e.message : "Kitchen connection interrupted.");
      }
    } finally {
      loading.current = false;
    }
  }, [branchId, tenantId]);

  useEffect(() => {
    const refresh = () => { void load(); };
    void Promise.resolve().then(refresh);
    const poll = window.setInterval(refresh, POLL_INTERVAL_MS);
    const clock = window.setInterval(() => setNow(Date.now()), 15000);
    const onVisibility = () => { if (document.visibilityState === "visible") refresh(); };
    const onOnline = () => { setConnected(true); refresh(); };
    const onOffline = () => setConnected(false);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(poll);
      window.clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [load]);

  async function updateStatus(order: KitchenOrder, status: OrderStatus) {
    const key = order.id;
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to update order.");
      setNotice(`${order.orderNumber} moved to ${status}.`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update order.");
    } finally {
      setBusy("");
    }
  }

  const pending = useMemo(() => orders.filter((order) => order.status === "pending"), [orders]);
  const accepted = useMemo(() => orders.filter((order) => order.status === "accepted"), [orders]);
  const preparing = useMemo(() => orders.filter((order) => order.status === "preparing"), [orders]);
  const canAccept = ["owner", "manager"].includes(role);

  function renderOrder(order: KitchenOrder) {
    const age = getKitchenOrderAgeMinutes(order.createdAt, order.statusUpdatedAt, now);
    const action = order.status === "accepted"
      ? { status: "preparing" as const, label: "Start preparing" }
      : order.status === "preparing"
        ? { status: "ready" as const, label: "Mark ready" }
        : canAccept ? { status: "accepted" as const, label: "Accept order" } : null;
    return <article className="kitchen-order-card" key={order.id}>
      <div className="kitchen-order-top">
        <div><p className="kitchen-order-number">{order.orderNumber}</p><h3>{order.tableName}</h3></div>
        <span className={age >= 20 ? "kitchen-age kitchen-age-alert" : age >= 10 ? "kitchen-age kitchen-age-warn" : "kitchen-age"}>{formatKitchenAge(age)}</span>
      </div>
      <ul className="kitchen-order-items">
        {order.items.map((item, index) => <li key={`${order.id}-${index}`}>
          <strong>{item.quantity}×</strong><span>{item.name}</span>
          {item.modifiers.length > 0 && <small>{item.modifiers.join(", ")}</small>}
        </li>)}
      </ul>
      {order.note && <p className="kitchen-order-note"><strong>Note:</strong> {order.note}</p>}
      <div className="kitchen-order-footer">
        <span className="kitchen-status">{order.status}</span>
        {action && <button type="button" className="kitchen-action" disabled={!!busy} onClick={() => void updateStatus(order, action.status)}>
          {busy === order.id ? "Updating…" : action.label}
        </button>}
      </div>
    </article>;
  }

  if (!branches.length) return <section className="setup-panel"><p>No active branch is assigned to your account.</p></section>;

  return <div className="kitchen-board">
    <section className="kitchen-toolbar">
      <label className="menu-branch-label">Branch
        <select value={branchId} onChange={(event) => setBranchId(event.target.value)}>
          {branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
      </label>
      <div className="kitchen-connection" role="status">
        <span className={connected ? "kitchen-connection-dot" : "kitchen-connection-dot kitchen-connection-offline"} />
        {connected ? "Connected · refreshes every 5 seconds" : "Reconnecting…"}
        {lastUpdated && <small>Updated {lastUpdated.toLocaleTimeString()}</small>}
      </div>
      <button type="button" className="button-secondary kitchen-refresh" onClick={() => void load()} disabled={!!busy}>Refresh now</button>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <div className="kitchen-summary" aria-live="polite">
      <span><strong>{pending.length}</strong> New</span>
      <span><strong>{accepted.length}</strong> Accepted</span>
      <span><strong>{preparing.length}</strong> Preparing</span>
    </div>
    <div className="kitchen-columns">
      <section className="kitchen-column">
        <header><h2>New orders</h2><span>{pending.length}</span></header>
        {pending.length ? pending.map(renderOrder) : <p className="kitchen-empty">No new orders waiting.</p>}
      </section>
      <section className="kitchen-column">
        <header><h2>Accepted</h2><span>{accepted.length}</span></header>
        {accepted.length ? accepted.map(renderOrder) : <p className="kitchen-empty">No accepted orders.</p>}
      </section>
      <section className="kitchen-column">
        <header><h2>Preparing</h2><span>{preparing.length}</span></header>
        {preparing.length ? preparing.map(renderOrder) : <p className="kitchen-empty">Nothing being prepared.</p>}
      </section>
    </div>
  </div>;
}
