"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
export default function RegisterPage() {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
    const result = await response.json() as { error?: string };
    if (!response.ok) { setError(result.error ?? "Registration failed."); setBusy(false); return; }
    const login = await signIn("credentials", { email: form.get("email"), password: form.get("password"), redirect: false, callbackUrl: "/dashboard" });
    if (login?.error) { setError("Account created. Please sign in."); setBusy(false); return; }
    window.location.assign(login?.url ?? "/dashboard");
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">START YOUR RESTAURANT JOURNEY</p><h1>Create your account</h1><p className="muted">Start with a free trial. Create your restaurant workspace next.</p>
    <form onSubmit={submit} className="auth-form"><label>Full name<input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label><label>Email address<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete="new-password" minLength={10} required /><small>At least 10 characters, including uppercase, lowercase and a number.</small></label>{error && <p role="alert" className="form-error">{error}</p>}<button disabled={busy}>{busy ? "Creating account…" : "Create account"}</button></form>
    <div className="auth-divider">or</div><button className="button-secondary" onClick={() => signIn("google", { callbackUrl: "/dashboard" })}>Sign up with Google</button><p className="auth-foot">Already registered? <Link href="/sign-in">Sign in</Link></p></section></main>;
}
