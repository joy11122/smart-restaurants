"use client";

import { useState } from "react";

type Customer = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  marketingConsent: boolean;
  firstSeenAt: string;
  lastSeenAt: string;
  orderCount: number;
  lifetimeOrderValue: number;
};

export default function CustomersManager({ tenantId }: { tenantId: string }) {
  const [query, setQuery] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  async function search(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/tenants/${encodeURIComponent(tenantId)}/customers?q=${encodeURIComponent(query)}`, { cache: "no-store" });
      const body = await response.json() as { customers?: Customer[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Unable to load customers.");
      setCustomers(body.customers ?? []);
      setSearched(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load customers.");
    } finally {
      setLoading(false);
    }
  }

  return <section className="customer-manager">
    <form className="customer-search" onSubmit={search}>
      <label htmlFor="customer-query">Search name, phone or email</label>
      <div><input id="customer-query" value={query} maxLength={80} onChange={(event) => setQuery(event.target.value)} placeholder="Search guests…" /><button disabled={loading}>{loading ? "Searching…" : "Search guests"}</button></div>
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    {searched && <p className="muted customer-result-count">{customers.length} guest profile(s) found (maximum 50 per search).</p>}
    <div className="customer-list">
      {customers.map((customer) => <article className="customer-card" key={customer.id}>
        <div className="customer-card-heading"><div><h2>{customer.name}</h2><p>{customer.phone || "No phone"}{customer.email ? " · " + customer.email : ""}</p></div><span className={customer.marketingConsent ? "customer-consent customer-consent-yes" : "customer-consent"}>{customer.marketingConsent ? "Marketing opt-in" : "No marketing consent"}</span></div>
        <div className="customer-stats"><span><strong>{customer.orderCount}</strong> orders</span><span><strong>{customer.lifetimeOrderValue.toFixed(2)}</strong> order value</span><span>Last seen {new Date(customer.lastSeenAt).toLocaleDateString()}</span></div>
      </article>)}
      {searched && customers.length === 0 && <p className="customer-empty">No guest profiles found. Guests appear here only after sharing a phone number or email during QR ordering.</p>}
      {!searched && <p className="customer-empty">Search to view up to 50 recent guest profiles.</p>}
    </div>
  </section>;
}
