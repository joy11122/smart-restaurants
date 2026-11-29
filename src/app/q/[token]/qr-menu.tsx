"use client";

import { useEffect, useMemo, useState } from "react";

type Localized = { en: string; bn?: string };
type MenuOption = { _id: string; name: Localized; price: number; isAvailable: boolean };
type ModifierGroup = { _id: string; name: Localized; required: boolean; minSelections: number; maxSelections: number; options: MenuOption[] };
type MenuItem = { _id: string; categoryId: string; name: Localized; description: string; price: number; imageUrl: string; dietaryTags: string[]; modifierGroups: ModifierGroup[] };
type Category = { _id: string; name: Localized; description: string };
type MenuData = { restaurant: { name: string; currency: string }; branch: { name: string }; table: { name: string }; categories: Category[]; items: MenuItem[] };
type CartLine = { itemId: string; quantity: number; modifiers: Array<{ groupId: string; optionIds: string[] }> };

export default function QrMenu({ token }: { token: string }) {
  const [data, setData] = useState<MenuData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [choices, setChoices] = useState<Record<string, string[]>>({});
  const [note, setNote] = useState("");
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<{ orderNumber: string; total: number; currency: string } | null>(null);
  const [requestKey, setRequestKey] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/public/menu/" + encodeURIComponent(token), { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json() as MenuData & { error?: string };
        if (!response.ok) throw new Error(body.error || "Unable to load menu.");
        if (active) setData(body);
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Unable to load menu."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const estimate = useMemo(() => {
    if (!data) return 0;
    return cart.reduce((sum, line) => {
      const item = data.items.find((candidate) => candidate._id === line.itemId);
      if (!item) return sum;
      const extra = line.modifiers.flatMap((selection) => selection.optionIds.map((id) => item.modifierGroups.find((group) => group._id === selection.groupId)?.options.find((option) => option._id === id)?.price ?? 0)).reduce((a, b) => a + b, 0);
      return sum + (item.price + extra) * line.quantity;
    }, 0);
  }, [cart, data]);

  function addItem(item: MenuItem) {
    setRequestKey("");
    const modifiers = item.modifierGroups.map((group) => ({ groupId: group._id, optionIds: choices[item._id + ":" + group._id] ?? [] }));
    const invalid = item.modifierGroups.find((group) => {
      const count = modifiers.find((entry) => entry.groupId === group._id)?.optionIds.length ?? 0;
      const minimum = group.required ? Math.max(1, group.minSelections) : group.minSelections;
      return count < minimum || count > group.maxSelections;
    });
    if (invalid) { setError("Choose " + (invalid.required ? Math.max(1, invalid.minSelections) : invalid.minSelections) + ((invalid.required ? Math.max(1, invalid.minSelections) : invalid.minSelections) === 1 ? " option" : " options") + " for " + invalid.name.en + "."); return; }
    setError("");
    setCart((current) => {
      const existing = current.find((line) => line.itemId === item._id && JSON.stringify(line.modifiers) === JSON.stringify(modifiers));
      if (existing) return current.map((line) => line === existing ? { ...line, quantity: Math.min(20, line.quantity + 1) } : line);
      return [...current, { itemId: item._id, quantity: 1, modifiers }];
    });
  }

  async function placeOrder() {
    if (!cart.length || submitting) return;
    setSubmitting(true); setError("");
    const idempotencyKey = requestKey || crypto.randomUUID();
    setRequestKey(idempotencyKey);
    try {
      const response = await fetch("/api/public/orders/" + encodeURIComponent(token), {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey, note, items: cart, guest: (guestPhone.trim() || guestEmail.trim()) ? { name: guestName, phone: guestPhone, email: guestEmail, marketingConsent } : undefined }),
      });
      const body = await response.json() as { order?: { orderNumber?: string; total?: number; currency?: string }; error?: string };
      if (!response.ok || !body.order) throw new Error(body.error || "Order could not be placed.");
      setSuccess({ orderNumber: body.order.orderNumber || "Confirmed", total: body.order.total ?? estimate, currency: body.order.currency || data?.restaurant.currency || "BDT" });
      setCart([]); setRequestKey("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Order could not be placed."); }
    finally { setSubmitting(false); }
  }

  if (loading) return <main className="public-menu-shell"><p className="public-menu-muted">Loading menu…</p></main>;
  if (error && !data) return <main className="public-menu-shell"><section className="public-menu-panel"><h1>Menu unavailable</h1><p>{error}</p></section></main>;
  if (!data) return null;

  return <main className="public-menu-shell">
    <header className="public-menu-header"><p className="public-menu-eyebrow">DIGITAL MENU</p><h1>{data.restaurant.name}</h1><p>{data.branch.name} · Table {data.table.name}</p></header>
    {success ? <section className="public-menu-panel public-order-success"><h2>Order received</h2><p>Your order number is <strong>{success.orderNumber}</strong>.</p><p>Total: {success.currency} {success.total.toFixed(2)}</p><button onClick={() => setSuccess(null)}>Place another order</button></section> : <>
      {data.categories.map((category) => {
        const items = data.items.filter((item) => item.categoryId === category._id);
        if (!items.length) return null;
        return <section className="public-menu-category" key={category._id}><h2>{category.name.en}</h2>{category.description && <p>{category.description}</p>}
          <div className="public-menu-grid">{items.map((item) => <article className="public-menu-item" key={item._id}>
            {item.imageUrl && <img src={item.imageUrl} alt="" loading="lazy" />}
            <div className="public-menu-item-body"><div className="public-menu-item-title"><h3>{item.name.en}</h3><strong>{data.restaurant.currency} {item.price.toFixed(2)}</strong></div>
              {item.description && <p>{item.description}</p>}
              {item.modifierGroups.map((group) => <fieldset className="public-menu-modifiers" key={group._id}><legend>{group.name.en} {group.minSelections > 0 ? "(required)" : "(optional)"}</legend>
                {group.options.filter((option) => option.isAvailable).map((option) => <label key={option._id}><input type="checkbox" checked={(choices[item._id + ":" + group._id] ?? []).includes(option._id)} disabled={!(choices[item._id + ":" + group._id] ?? []).includes(option._id) && (choices[item._id + ":" + group._id] ?? []).length >= group.maxSelections} onChange={(event) => setChoices((current) => { const key = item._id + ":" + group._id; const selected = current[key] ?? []; return { ...current, [key]: event.target.checked ? [...selected, option._id] : selected.filter((id) => id !== option._id) }; })} />{option.name.en} {option.price > 0 ? "+ " + data.restaurant.currency + " " + option.price.toFixed(2) : ""}</label>)}
              </fieldset>)}
              <button className="public-menu-add" onClick={() => addItem(item)}>Add to order</button>
            </div></article>)}</div>
        </section>;
      })}
      <section className="public-menu-cart"><div><h2>Your order</h2><p>{cartCount} item(s) · Estimated {data.restaurant.currency} {estimate.toFixed(2)}</p></div>
        {cart.map((line, index) => <div className="public-cart-line" key={index}><span>{data.items.find((item) => item._id === line.itemId)?.name.en || "Item"} × {line.quantity}</span><div><button aria-label="Decrease quantity" onClick={() => { setRequestKey(""); setCart((current) => current.flatMap((entry, i) => i !== index ? [entry] : entry.quantity <= 1 ? [] : [{ ...entry, quantity: entry.quantity - 1 }])); }}>−</button><button aria-label="Increase quantity" onClick={() => { setRequestKey(""); setCart((current) => current.map((entry, i) => i === index ? { ...entry, quantity: Math.min(20, entry.quantity + 1) } : entry)); }}>+</button></div></div>)}
        <label className="public-menu-note">Special instructions<textarea value={note} maxLength={500} onChange={(event) => { setRequestKey(""); setNote(event.target.value); }} placeholder="Any requests for the kitchen?" /></label>
        <fieldset className="public-menu-guest"><legend>Guest details (optional)</legend>
          <label>Your name<input autoComplete="name" maxLength={120} value={guestName} onChange={(event) => setGuestName(event.target.value)} placeholder="Name" /></label>
          <label>Phone<input type="tel" autoComplete="tel" maxLength={24} value={guestPhone} onChange={(event) => setGuestPhone(event.target.value)} placeholder="+880…" /></label>
          <label>Email<input type="email" autoComplete="email" maxLength={254} value={guestEmail} onChange={(event) => setGuestEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label><input type="checkbox" checked={marketingConsent} onChange={(event) => setMarketingConsent(event.target.checked)} /> I agree to receive occasional offers and updates from this restaurant.</label>
          <p>Your contact details are optional and used to recognize your visits. Offers are sent only with your consent.</p>
        </fieldset>
        {error && <p className="public-menu-error" role="alert">{error}</p>}
        <button className="public-menu-submit" disabled={!cart.length || submitting} onClick={placeOrder}>{submitting ? "Sending…" : "Place order"}</button>
      </section>
    </>}
  </main>;
}
