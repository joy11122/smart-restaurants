"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export default function ResendVerificationPage() {
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    const email = new FormData(event.currentTarget).get("email");
    try {
      const response = await fetch("/api/auth/request-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Request failed.");
      setMessage(data.message ?? "If verification is needed, an email will be sent.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Request failed."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">EMAIL VERIFICATION</p><h1>Send a new verification link</h1><form className="auth-form" onSubmit={submit}><label>Email address<input name="email" type="email" autoComplete="email" required /></label>{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="form-success">{message}</p>}<button disabled={busy}>{busy ? "Sending…" : "Send verification email"}</button></form><p className="auth-foot"><Link href="/sign-in">Back to sign in</Link></p></section></main>;
}
