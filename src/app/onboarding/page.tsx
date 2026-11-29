import { redirect } from "next/navigation";
import { auth } from "../../../auth";
import OnboardingForm from "./onboarding-form";
export default async function OnboardingPage() {
  const session = await auth(); if (!session?.user?.id) redirect("/sign-in");
  return <main className="auth-shell"><section className="auth-card onboarding-card"><p className="eyebrow">14-DAY FREE TRIAL</p><h1>Create your restaurant</h1><p className="muted">Your workspace, owner membership, main branch and trial subscription are created together.</p><OnboardingForm /></section></main>;
}
