"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export default function RegisterPage() {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
      const result = await response.json() as { error?: string; verificationEmailSent?: boolean };
      if (!response.ok) throw new Error(result.error ?? "Registration failed.");
      setNotice(result.verificationEmailSent ? "Account created. Check your inbox for the verification link." : "Account created, but email delivery is not configured. Ask the administrator to configure RESEND_API_KEY, then request a new verification email from sign in.");
      formElement.reset();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Registration failed."); }
    finally { setBusy(false); }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">START YOUR RESTAURANT JOURNEY</p><h1>Create your account</h1><p className="muted">Start with a free trial. Verify your email to sign in.</p>
    <form onSubmit={submit} className="auth-form"><label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label><label>Email address<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>At least 10 characters, including uppercase, lowercase and a number.</small></label>{error && <p role="alert" className="form-error">{error}</p>}{notice && <p role="status" className="form-success">{notice}</p>}<button disabled={busy}>{busy ? "Creating account…" : "Create account"}</button></form>
    <p className="auth-foot">Already registered? <Link href="/sign-in">Sign in</Link></p></section></main>;
}
