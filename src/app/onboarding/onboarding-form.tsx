"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
export default function OnboardingForm() {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const router = useRouter();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const formElement = event.currentTarget;
    try {
      const payload = Object.fromEntries(new FormData(formElement).entries());
      const response = await fetch("/api/tenants", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { error?: string };
      if (!response.ok) { setError(result.error ?? "Could not create workspace."); return; }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to create the workspace right now. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={submit} className="auth-form"><label>Restaurant name<input name="restaurantName" minLength={2} maxLength={120} required /></label><label>Restaurant URL slug<input name="slug" pattern="[a-z0-9]+(-[a-z0-9]+)*" minLength={3} maxLength={48} placeholder="my-restaurant" required /></label><label>Business type<select name="businessType" defaultValue="restaurant"><option value="restaurant">Restaurant</option><option value="cafe">Café</option><option value="fine_dining">Fine dining</option><option value="other">Other</option></select></label><label>Contact email<input name="contactEmail" type="email" required /></label><label>Contact phone<input name="contactPhone" type="tel" /></label><label>First branch name<input name="branchName" defaultValue="Main Branch" required /></label><label>Address<textarea name="address" minLength={5} required /></label><label>City<input name="city" defaultValue="Dhaka" required /></label><label>Default language<select name="locale" defaultValue="en"><option value="en">English</option><option value="bn">বাংলা</option><option value="bi">Banglish</option></select></label>{error && <p role="alert" className="form-error">{error}</p>}<button disabled={busy}>{busy ? "Creating workspace…" : "Create workspace"}</button></form>;
}
