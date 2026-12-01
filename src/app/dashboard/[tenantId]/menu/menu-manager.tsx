"use client";
import { useEffect, useMemo, useState } from "react";
type Branch = { id: string; name: string };
type Category = { id: string; branchId: string; name: { en: string; bn?: string }; slug: string; description: string; isActive: boolean };
type Item = { id: string; branchId: string; categoryId: string; name: { en: string; bn?: string }; description: string; price: number; isAvailable: boolean; dietaryTags: string[]; kitchenStation: string; modifierGroups: Array<{ name: { en: string; bn?: string }; required: boolean; minSelections: number; maxSelections: number; options: Array<{ name: { en: string; bn?: string }; price: number; isAvailable: boolean }> }> };
export default function MenuManager({ tenantId, role, branches, initialCategories, initialItems }: { tenantId: string; role: string; branches: Branch[]; initialCategories: Category[]; initialItems: Item[] }) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const [categories, setCategories] = useState(initialCategories);
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState(""); const [notice, setNotice] = useState(""); const [busy, setBusy] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  useEffect(() => {
    if (!categoryModalOpen) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape" && !busy) setCategoryModalOpen(false); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [categoryModalOpen, busy]);
  const canManage = role === "owner" || role === "manager";
  const visibleCategories = useMemo(() => categories.filter((c) => c.branchId === branchId), [categories, branchId]);
  const visibleItems = useMemo(() => items.filter((i) => i.branchId === branchId), [items, branchId]);
  const base = `/api/tenants/${tenantId}/branches/${branchId}/menu`;
  async function api(path: string, method: string, body?: unknown) {
    const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    const data = await response.json() as { error?: string; category?: Record<string, unknown>; item?: Record<string, unknown> };
    if (!response.ok) throw new Error(data.error ?? "Request failed.");
    return data;
  }
  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement); setBusy(true); setError(""); setNotice("");
    try {
      const data = await api(`${base}/categories`, "POST", { name: { en: form.get("en"), bn: form.get("bn") }, slug: form.get("slug"), description: form.get("description") });
      const c = data.category as unknown as { _id: string; name: Category["name"]; slug: string; description: string; isActive: boolean };
      setCategories((old) => [...old, { id: String(c._id), branchId, name: c.name, slug: c.slug, description: c.description ?? "", isActive: c.isActive }]);
      formElement.reset(); setCategoryModalOpen(false); setNotice("Category added.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add category."); } finally { setBusy(false); }
  }
  async function addItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget; const form = new FormData(formElement); setBusy(true); setError(""); setNotice("");
    try {
      let modifierGroups: Item["modifierGroups"] = [];
      const modifierText = String(form.get("modifierGroups") ?? "").trim();
      if (modifierText) {
        const parsedModifiers: unknown = JSON.parse(modifierText);
        if (!Array.isArray(parsedModifiers)) throw new Error("Modifier groups must be a JSON array.");
        modifierGroups = parsedModifiers as Item["modifierGroups"];
      }
      const data = await api(`${base}/items`, "POST", { categoryId: form.get("categoryId"), name: { en: form.get("itemEn"), bn: form.get("itemBn") }, description: form.get("itemDescription"), price: form.get("price"), imageUrl: form.get("imageUrl"), dietaryTags: form.getAll("dietaryTags"), kitchenStation: form.get("kitchenStation"), modifierGroups });
      const i = data.item as unknown as Item & { _id: string };
      setItems((old) => [...old, { ...i, id: String(i._id), branchId }]); formElement.reset(); setNotice("Menu item added.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add item."); } finally { setBusy(false); }
  }
  async function toggleItem(item: Item) {
    setError(""); setNotice("");
    try { await api(`${base}/items/${item.id}`, "PATCH", { isAvailable: !item.isAvailable }); setItems((old) => old.map((i) => i.id === item.id ? { ...i, isAvailable: !i.isAvailable } : i)); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update availability."); }
  }
  async function updateKitchenStation(item: Item, kitchenStation: string) {
    setError(""); setNotice("");
    try {
      await api(`${base}/items/${item.id}`, "PATCH", { kitchenStation });
      setItems((old) => old.map((entry) => entry.id === item.id ? { ...entry, kitchenStation } : entry));
      setNotice(`${item.name.en} routed to ${kitchenStation}.`);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update kitchen station."); }
  }
  async function deleteItem(item: Item) {
    if (!window.confirm(`Delete ${item.name.en}?`)) return;
    try { await api(`${base}/items/${item.id}`, "DELETE"); setItems((old) => old.filter((i) => i.id !== item.id)); setNotice("Menu item deleted."); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete item."); }
  }
  if (!branches.length) return <section className="setup-panel"><p>No active branch found. Add a branch in restaurant setup first.</p></section>;
  return <div className="setup-manager">
    <section className="setup-panel"><label className="menu-branch-label">Branch<select value={branchId} onChange={(e) => setBranchId(e.target.value)}>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label></section>
    {error && <p className="form-error" role="alert">{error}</p>}{notice && <p className="form-success" role="status">{notice}</p>}
    {canManage && <section className="setup-panel menu-category-toolbar"><div><h2>Menu categories</h2><p className="muted">Create and organize the categories shown on your digital menu.</p></div><button type="button" className="menu-add-category-button" onClick={() => { setError(""); setCategoryModalOpen(true); }}>＋ Add category</button></section>}
    {categoryModalOpen && <div className="menu-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) setCategoryModalOpen(false); }}>
      <section className="menu-category-modal" role="dialog" aria-modal="true" aria-labelledby="menu-category-modal-title" aria-describedby="menu-category-modal-description">
        <div className="menu-category-modal-heading"><div><span className="menu-category-modal-icon" aria-hidden="true">＋</span><div><h2 id="menu-category-modal-title">Add category</h2><p id="menu-category-modal-description">Create a category to keep your menu organized.</p></div></div><button type="button" className="menu-modal-close" aria-label="Close dialog" disabled={busy} onClick={() => setCategoryModalOpen(false)}>×</button></div>
        <form className="setup-form menu-category-modal-form" onSubmit={addCategory}>
          <label>Category name (English) <span aria-hidden="true">*</span><input name="en" required maxLength={120} placeholder="e.g. Biryani & Rice"/></label>
          <label>Category name (Bangla)<input name="bn" maxLength={120} placeholder="যেমন: বিরিয়ানি ও ভাত"/></label>
          <label className="setup-wide">URL slug <span aria-hidden="true">*</span><input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" required placeholder="e.g. biryani-rice"/><small>Use lowercase letters, numbers and hyphens only.</small></label>
          <label className="setup-wide">Description (optional)<textarea name="description" rows={3} maxLength={500} placeholder="A short description for this category..."/></label>
          {error && <p className="form-error setup-wide" role="alert">{error}</p>}
          <div className="menu-category-modal-actions setup-wide"><button type="button" className="menu-modal-cancel" disabled={busy} onClick={() => setCategoryModalOpen(false)}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving..." : "Save category"}</button></div>
        </form>
      </section>
    </div>}
    {canManage && visibleCategories.length > 0 && <section className="setup-panel"><h2>Add menu item</h2><form className="setup-form" onSubmit={addItem}>
      <label>Category<select name="categoryId" required>{visibleCategories.map((c) => <option key={c.id} value={c.id}>{c.name.en}</option>)}</select></label>
      <label>Item name (English)<input name="itemEn" required maxLength={120}/></label><label>Item name (Bangla)<input name="itemBn" maxLength={120}/></label><label>Price (BDT)<input name="price" type="number" min="0" max="1000000" step="0.01" required/></label><label>Kitchen station<select name="kitchenStation"><option>General</option><option>Hot Kitchen</option><option>Cold Kitchen</option><option>Grill</option><option>Bar</option><option>Dessert</option></select></label><label className="setup-wide">Description<input name="itemDescription" maxLength={1000}/></label><label className="setup-wide">Image URL (optional)<input name="imageUrl" type="url" maxLength={2048} placeholder="https://..."/></label>
      <label className="setup-wide">Modifier groups (JSON, optional)<textarea name="modifierGroups" rows={5} placeholder={'[{"name":{"en":"Size"},"required":true,"minSelections":1,"maxSelections":1,"options":[{"name":{"en":"Large"},"price":50}]}]'}/><small>Define options such as size, toppings or extras. Prices are added to the base item price.</small></label>
      <fieldset className="menu-tags"><legend>Dietary tags</legend>{["vegetarian","vegan","halal","gluten_free","spicy"].map((tag) => <label key={tag}><input type="checkbox" name="dietaryTags" value={tag}/>{tag.replace("_"," ")}</label>)}</fieldset><button disabled={busy}>Add menu item</button>
    </form></section>}
    {visibleCategories.map((category) => <section className="setup-panel" key={category.id}><div className="setup-panel-heading"><div><h2>{category.name.en} {category.name.bn && <small>{category.name.bn}</small>}</h2><p className="muted">{category.description || category.slug}</p></div><span className="status-pill">{category.isActive ? "Active" : "Inactive"}</span></div>
      <div className="menu-item-list">{visibleItems.filter((i) => i.categoryId === category.id).map((item) => <article className="menu-item-row" key={item.id}><div><strong>{item.name.en}</strong>{item.name.bn && <small>{item.name.bn}</small>}<p>{item.description}</p>{item.modifierGroups.length > 0 && <ul className="menu-modifier-summary">{item.modifierGroups.map((group, index) => <li key={`${item.id}-modifier-${index}`}><strong>{group.name.en}</strong>: {group.options.map((option) => `${option.name.en}${option.price > 0 ? ` (+৳${option.price.toFixed(2)})` : ""}`).join(", ")}</li>)}</ul>}<span>৳{item.price.toFixed(2)} · {item.dietaryTags.join(", ") || "No dietary tags"} · Station: {item.kitchenStation || "General"}</span></div><div className="menu-item-actions"><label>Kitchen station<select aria-label={`Kitchen station for ${item.name.en}`} value={item.kitchenStation || "General"} onChange={(event) => void updateKitchenStation(item, event.target.value)}>{["General", "Hot Kitchen", "Cold Kitchen", "Grill", "Bar", "Dessert"].map((station) => <option key={station}>{station}</option>)}</select></label><span className={item.isAvailable ? "status-pill" : "status-pill status-off"}>{item.isAvailable ? "Available" : "Unavailable"}</span>{canManage && <><button type="button" className="button-secondary" onClick={() => toggleItem(item)}>{item.isAvailable ? "Mark unavailable" : "Make available"}</button><button type="button" className="button-secondary" onClick={() => deleteItem(item)}>Delete</button></>}</div></article>)}{!visibleItems.some((i) => i.categoryId === category.id) && <p className="muted">No items in this category yet.</p>}</div>
    </section>)}
    {!visibleCategories.length && <section className="setup-panel"><p className="muted">No categories yet. Add your first menu category above.</p></section>}
  </div>;
}
