"use client";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
export default function SignInPage() {
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const result = await signIn("credentials", { email: data.get("email"), password: data.get("password"), redirect: false, callbackUrl: new URLSearchParams(window.location.search).get("callbackUrl") ?? "/dashboard" });
      if (result?.error) setError("Email or password is incorrect.");
      else window.location.assign(result?.url ?? "/dashboard");
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <main className="auth-shell"><section className="auth-card"><Link className="brand" href="/">Smart Restaurants</Link><p className="eyebrow">WELCOME BACK</p><h1>Sign in to your workspace</h1><p className="muted">Manage orders, tables, kitchen operations and more.</p>
    <form onSubmit={submit} className="auth-form"><label>Email address<input name="email" type="email" autoComplete="email" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label>{error && <p role="alert" className="form-error">{error}</p>}<button disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button></form>
    <div className="auth-divider">or continue with</div><button className="button-secondary" onClick={() => signIn("google", { callbackUrl: "/dashboard" })}>Continue with Google</button><p className="auth-foot"><Link href="/forgot-password">Forgot password?</Link> · <Link href="/resend-verification">Resend verification email</Link></p><p className="auth-foot">New here? <Link href="/register">Create an account</Link></p></section></main>;
}
