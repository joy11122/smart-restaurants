"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { OrderStatus } from "@/lib/order-workflow";
import { formatKitchenAge, getKitchenOrderAgeMinutes } from "@/lib/kitchen-queue";

type Branch = { id: string; name: string };
type KitchenItem = { id: string; name: string; quantity: number; station: string; kitchenStatus: "pending" | "preparing" | "ready"; modifiers: string[] };
type KitchenOrder = {
  id: string; orderNumber: string; tableName: string;
  status: "pending" | "accepted" | "preparing";
  items: KitchenItem[]; note: string; createdAt: string; statusUpdatedAt: string;
};
type QueueResponse = { orders?: KitchenOrder[]; error?: string };
const POLL_INTERVAL_MS = 5000;

export default function KitchenDisplay({ tenantId, role, branches }: { tenantId: string; role: string; branches: Branch[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [now, setNow] = useState(0);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [connected, setConnected] = useState(true);
  const [pushConnected, setPushConnected] = useState(false);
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
    } finally { loading.current = false; }
  }, [branchId, tenantId]);

  useEffect(() => {
    const refresh = () => { void load(); };
    void Promise.resolve().then(refresh);
    const poll = window.setInterval(refresh, pushConnected ? 30000 : POLL_INTERVAL_MS);
    const clock = window.setInterval(() => setNow(Date.now()), 15000);
    const onVisibility = () => { if (document.visibilityState === "visible") refresh(); };
    const onOnline = () => { setConnected(true); refresh(); };
    const onOffline = () => setConnected(false);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearInterval(poll); window.clearInterval(clock);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline);
    };
  }, [load, pushConnected]);

  useEffect(() => {
    if (!branchId) return;
    const events = new EventSource(`/api/tenants/${tenantId}/branches/${branchId}/kitchen/events`);
    events.addEventListener("ready", () => setPushConnected(true));
    events.addEventListener("refresh", () => { setPushConnected(true); void load(); });
    events.addEventListener("unavailable", () => setPushConnected(false));
    events.onerror = () => setPushConnected(false);
    return () => { events.close(); setPushConnected(false); };
  }, [branchId, tenantId, load]);

  async function updateOrderStatus(order: KitchenOrder, status: OrderStatus) {
    setBusy(order.id); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/orders/${order.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to update order.");
      setNotice(`${order.orderNumber} accepted.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update order."); }
    finally { setBusy(""); }
  }

  async function updateItemStatus(order: KitchenOrder, item: KitchenItem) {
    const next = item.kitchenStatus === "pending" ? "preparing" : "ready";
    const key = order.id + ":" + item.id;
    setBusy(key); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/tenants/${tenantId}/branches/${branchId}/kitchen/orders/${order.id}/items/${item.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }),
      });
      const data = await response.json() as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to update kitchen item.");
      setNotice(`${item.name} · ${item.station}: ${next}.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to update kitchen item."); }
    finally { setBusy(""); }
  }

  const pending = useMemo(() => orders.filter((order) => order.status === "pending"), [orders]);
  const active = useMemo(() => orders.filter((order) => order.status !== "pending"), [orders]);
  const canAccept = ["owner", "manager"].includes(role);

  function renderOrder(order: KitchenOrder) {
    const age = getKitchenOrderAgeMinutes(order.createdAt, order.statusUpdatedAt, now);
    const stations = [...new Set(order.items.map((item) => item.station || "General"))];
    return <article className="kitchen-order-card" key={order.id}>
      <div className="kitchen-order-top">
        <div><p className="kitchen-order-number">{order.orderNumber}</p><h3>{order.tableName}</h3></div>
        <span className={age >= 20 ? "kitchen-age kitchen-age-alert" : age >= 10 ? "kitchen-age kitchen-age-warn" : "kitchen-age"}>{formatKitchenAge(age)}</span>
      </div>
      {stations.map((station) => <section className="kitchen-station-group" key={station}>
        <h4>{station}</h4>
        <ul className="kitchen-order-items">
          {order.items.filter((item) => (item.station || "General") === station).map((item) => <li key={item.id || item.name}>
            <strong>{item.quantity}×</strong><span>{item.name}</span>
            {item.modifiers.length > 0 && <small>{item.modifiers.join(", ")}</small>}
            <span className="kitchen-status">{item.kitchenStatus}</span>
            {order.status !== "pending" && item.id && item.kitchenStatus !== "ready" && <button type="button" className="kitchen-action" disabled={!!busy} onClick={() => void updateItemStatus(order, item)}>
              {busy === order.id + ":" + item.id ? "Updating…" : item.kitchenStatus === "pending" ? "Start item" : "Mark item ready"}
            </button>}
          </li>)}
        </ul>
      </section>)}
      {order.note && <p className="kitchen-order-note"><strong>Note:</strong> {order.note}</p>}
      {order.status === "pending" && canAccept && <div className="kitchen-order-footer">
        <span className="kitchen-status">New order</span>
        <button type="button" className="kitchen-action" disabled={!!busy} onClick={() => void updateOrderStatus(order, "accepted")}>
          {busy === order.id ? "Updating…" : "Accept order"}
        </button>
      </div>}
    </article>;
  }

  if (!branches.length) return <section className="setup-panel"><p>No active branch is assigned to your account.</p></section>;
  return <div className="kitchen-board">
    <section className="kitchen-toolbar">
      <label className="menu-branch-label">Branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)}>{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
      <div className="kitchen-connection" role="status">
        <span className={connected ? "kitchen-connection-dot" : "kitchen-connection-dot kitchen-connection-offline"} />
        {connected ? (pushConnected ? "Live updates · 30-second safety refresh" : "Connected · polling every 5 seconds") : "Reconnecting…"}
        {lastUpdated && <small>Updated {lastUpdated.toLocaleTimeString()}</small>}
      </div>
      <button type="button" className="button-secondary kitchen-refresh" onClick={() => void load()} disabled={!!busy}>Refresh now</button>
    </section>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p className="form-success" role="status">{notice}</p>}
    <div className="kitchen-summary" aria-live="polite"><span><strong>{pending.length}</strong> New</span><span><strong>{active.length}</strong> In kitchen</span><span><strong>{orders.reduce((sum, order) => sum + order.items.filter((item) => item.kitchenStatus === "ready").length, 0)}</strong> Items ready</span></div>
    <div className="kitchen-columns">
      <section className="kitchen-column"><header><h2>New orders</h2><span>{pending.length}</span></header>{pending.length ? pending.map(renderOrder) : <p className="kitchen-empty">No new orders waiting.</p>}</section>
      <section className="kitchen-column"><header><h2>Kitchen in progress</h2><span>{active.length}</span></header>{active.length ? active.map(renderOrder) : <p className="kitchen-empty">Nothing being prepared.</p>}</section>
    </div>
  </div>;
}
