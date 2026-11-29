export default function PaymentReturnPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  return <main className="auth-page"><section className="auth-card">
    <h1>Payment processing</h1>
    <p>Your payment status is being confirmed securely with the payment provider.</p>
    <p>Do not make another payment while confirmation is pending. You can return to the restaurant staff for an updated receipt.</p>
    <small>Return status: pending provider verification</small>
  </section></main>;
}
