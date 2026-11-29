"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export function ResetPasswordForm({ token }: { token: string }) {
  const [error, setError] = useState(""); const [message, setMessage] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    const password = new FormData(event.currentTarget).get("password");
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) });
      const data = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error ?? "Password reset failed.");
      setMessage(data.message ?? "Password updated.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Password reset failed."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">ACCOUNT RECOVERY</p><h1>Choose a new password</h1>{token ? <form className="auth-form" onSubmit={submit}><label>New password<input name="password" type="password" minLength={10} autoComplete="new-password" required /><small>At least 10 characters, including uppercase, lowercase and a number.</small></label>{error && <p role="alert" className="form-error">{error}</p>}{message && <p role="status" className="form-success">{message} <Link href="/sign-in">Sign in</Link></p>}<button disabled={busy || !!message}>{busy ? "Updating…" : "Update password"}</button></form> : <p className="form-error">This reset link is missing or invalid.</p>}<p className="auth-foot"><Link href="/sign-in">Back to sign in</Link></p></section></main>;
}
