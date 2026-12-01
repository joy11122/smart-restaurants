"use client";

import { useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";

type BranchItem = {
  id: string; name: string; slug: string; address: string; city: string; phone: string;
  isDefault: boolean; isActive: boolean; timezone: string; serviceChargePercent: number;
  vatPercent: number; receiptFooter: string;
};
type TableItem = { id: string; branchId: string; name: string; section: string; capacity: number; status: string; qrUrl: string };

const subscribeToOrigin = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export default function BranchSetupManager({ tenantId, role, initialBranches, initialTables }: {
  tenantId: string; role: string; initialBranches: BranchItem[]; initialTables: TableItem[];
}) {
  const [branches, setBranches] = useState(initialBranches);
  const [tables, setTables] = useState(initialTables);
  const origin = useSyncExternalStore(subscribeToOrigin, getBrowserOrigin, getServerOrigin);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const canManage = role === "owner" || role === "manager";
  async function request(path: string, method: string, body?: unknown) {
    const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const result = await response.json() as { error?: string; branch?: BranchItem; table?: TableItem; qrUrl?: string; success?: boolean };
    if (!response.ok) throw new Error(result.error ?? "Request failed.");
    return result;
  }
  async function addBranch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await request(`/api/tenants/${tenantId}/branches`, "POST", Object.fromEntries(form.entries()));
      if (result.branch) setBranches((current) => [...current, { ...result.branch!, id: String((result.branch as unknown as { _id: string })._id), isDefault: false, isActive: true, phone: "", timezone: "Asia/Dhaka", serviceChargePercent: 0, vatPercent: 0, receiptFooter: "" }]);
      formElement.reset(); setNotice("Branch created.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create branch."); }
    finally { setBusy(false); }
  }
  async function addTable(event: React.FormEvent<HTMLFormElement>, branchId: string) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const result = await request(`/api/tenants/${tenantId}/branches/${branchId}/tables`, "POST", Object.fromEntries(form.entries()));
      if (result.table) setTables((current) => [...current, { ...result.table!, id: result.table!.id, branchId, qrUrl: result.qrUrl ?? "" }]);
      setNotice(result.qrUrl ? "Table created. Its QR code is ready below." : "Table created.");
      formElement.reset();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create table."); }
    finally { setBusy(false); }
  }
  async function updateBranch(event: React.FormEvent<HTMLFormElement>, branch: BranchItem) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const form = new FormData(event.currentTarget);
    try {
      await request(`/api/tenants/${tenantId}/branches/${branch.id}`, "PATCH", {
        name: form.get("name"), address: form.get("address"), city: form.get("city"), phone: form.get("phone"),
        timezone: form.get("timezone"), serviceChargePercent: form.get("serviceChargePercent"),
        vatPercent: form.get("vatPercent"), receiptFooter: form.get("receiptFooter"),
      });
      setNotice(`${branch.name} settings saved.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save settings."); }
    finally { setBusy(false); }
  }
  async function changeTableStatus(table: TableItem, status: string) {
    setError(""); setNotice("");
    try {
      await request(`/api/tenants/${tenantId}/branches/${table.branchId}/tables/${table.id}`, "PATCH", { status });
      setTables((current) => current.map((item) => item.id === table.id ? { ...item, status } : item));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update table."); }
  }
  async function rotateQr(table: TableItem) {
    setError(""); setNotice("");
    try {
      const result = await request(`/api/tenants/${tenantId}/branches/${table.branchId}/tables/${table.id}/qr`, "POST");
      if (result.qrUrl) setTables((current) => current.map((item) => item.id === table.id ? { ...item, qrUrl: result.qrUrl! } : item));
      setNotice(result.qrUrl ? "QR code refreshed. The previous code is now invalid." : "QR link refreshed.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not refresh QR link."); }
  }
  return <div className="setup-manager">
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    {role === "owner" && <section className="setup-panel"><div className="setup-section-heading"><div><span className="setup-section-kicker">NEW LOCATION</span><h2>Add a branch</h2><p>Create another location and configure its regional settings.</p></div><span className="setup-section-icon" aria-hidden="true">＋</span></div><form className="setup-form" onSubmit={addBranch}>
      <label>Branch name<input name="name" minLength={2} maxLength={120} placeholder="e.g. Gulshan branch" required /></label>
      <label>Branch URL slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={2} placeholder="e.g. gulshan" required /><small>Used in your branch URL.</small></label>
      <label>Address<input name="address" minLength={5} placeholder="Street, area and building" required /></label>
      <label>City<input name="city" defaultValue="Dhaka" required /></label>
      <label>Timezone<input name="timezone" defaultValue="Asia/Dhaka" required /></label>
      <label>VAT (%)<input name="vatPercent" type="number" min="0" max="30" step="0.01" defaultValue="0" /></label>
      <label>Phone<input name="phone" placeholder="+880 1XXX-XXXXXX" /></label>
      <label>Service charge (%)<input name="serviceChargePercent" type="number" min="0" max="30" step="0.01" defaultValue="0" /></label>
      <label className="setup-wide">Receipt footer<input name="receiptFooter" maxLength={240} /></label>
      <button disabled={busy}>{busy ? "Saving…" : "Create branch"}</button>
    </form></section>}
    {branches.map((branch) => <section className="setup-panel" key={branch.id}>
      <div className="setup-panel-heading"><div><h2>{branch.name}</h2><p className="muted">{branch.city} · /{branch.slug} {branch.isDefault ? "· Default" : ""}</p></div><span className="status-pill">{branch.isActive ? "Active" : "Inactive"}</span></div>
      {canManage && <details><summary><span><strong>Branch settings</strong><small>Update contact, location and tax preferences</small></span><span className="setup-summary-chevron" aria-hidden="true">⌄</span></summary><form className="setup-form" onSubmit={(event) => updateBranch(event, branch)}>
        <label>Name<input name="name" defaultValue={branch.name} required /></label>
        <label>Address<input name="address" defaultValue={branch.address} required /></label>
        <label>Phone<input name="phone" defaultValue={branch.phone} /></label>
        <label>City<input name="city" defaultValue={branch.city} required /></label>
        <label>Timezone<input name="timezone" defaultValue={branch.timezone} required /></label>
        <label>VAT (%)<input name="vatPercent" type="number" min="0" max="30" step="0.01" defaultValue={branch.vatPercent} /></label>
        <label>Service charge (%)<input name="serviceChargePercent" type="number" min="0" max="30" step="0.01" defaultValue={branch.serviceChargePercent} /></label>
        <label className="setup-wide">Receipt footer<input name="receiptFooter" defaultValue={branch.receiptFooter} maxLength={240} placeholder="Thank you for dining with us" /></label>
        <button disabled={busy}>Save settings</button>
      </form></details>}
      <h3>Dining tables</h3><div className="table-list">{tables.filter((table) => table.branchId === branch.id).map((table) => <div className="table-row" key={table.id}><div><strong>{table.name}</strong><small>{table.section} · Seats {table.capacity}</small></div><select aria-label={`Status for ${table.name}`} value={table.status} disabled={!canManage} onChange={(event) => changeTableStatus(table, event.target.value)}><option value="available">Available</option><option value="occupied">Occupied</option><option value="reserved">Reserved</option><option value="inactive">Inactive</option></select><button type="button" className="button-secondary" onClick={() => rotateQr(table)} disabled={!canManage}>Refresh QR</button>{table.qrUrl && <details className="table-qr"><summary>Show QR code</summary><div className="table-qr-content"><QRCodeSVG value={origin ? new URL(table.qrUrl, origin).toString() : table.qrUrl} size={168} title={`QR code for ${table.name}`} /><a href={table.qrUrl} target="_blank" rel="noreferrer">Open guest menu</a></div></details>}</div>)}</div>
      {canManage && <form className="table-add-form" onSubmit={(event) => addTable(event, branch.id)}><input name="name" placeholder="Table name (e.g. T1)" aria-label="Table name" required /><input name="section" placeholder="Section" aria-label="Section" defaultValue="Main" /><input name="capacity" type="number" min="1" max="30" defaultValue="4" aria-label="Table capacity" /><button disabled={busy}>Add table</button></form>}
    </section>)}
    {!branches.length && <p className="muted">No active branches are assigned to your account.</p>}
  </div>;
}
