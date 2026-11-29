type AuthEmailInput = { to: string; subject: string; html: string };

export async function sendAuthEmail(input: AuthEmailInput) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from = process.env.AUTH_EMAIL_FROM || "Smart Restaurants <onboarding@resend.dev>";
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [input.to], subject: input.subject, html: input.html }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Authentication email delivery failed:", response.status, detail.slice(0, 500));
    return false;
  }
  return true;
}
