"use client";
import { useState } from "react";
import Link from "next/link";
export function InvitationAcceptForm({ token }: { token: string }) {
  const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function accept() {
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/invitations/accept", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
      const data = await response.json() as { message?: string; error?: string };
      if (response.status === 401) { window.location.assign(`/sign-in?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`); return; }
      if (!response.ok) throw new Error(data.error ?? "Unable to accept invitation.");
      setMessage(data.message ?? "Invitation accepted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to accept invitation."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">STAFF INVITATION</p><h1>Join a restaurant workspace</h1>{token ? <><p className="muted">Sign in with the invited email address, then accept the invitation.</p>{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="form-success">{message}</p>}<button disabled={busy || !!message} onClick={() => void accept()}>{busy ? "Accepting…" : "Accept invitation"}</button></> : <p className="form-error">Invitation token is missing.</p>}<p className="auth-foot"><Link href="/sign-in">Sign in</Link></p></section></main>;
}
