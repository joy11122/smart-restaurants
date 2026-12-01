export default function DashboardLoading() {
  return <main className="min-h-screen bg-slate-50 px-5 py-8 sm:px-8" aria-label="Loading dashboard" aria-busy="true">
    <div className="mx-auto max-w-7xl animate-pulse space-y-8">
      <div className="h-14 rounded-2xl bg-white" />
      <div className="space-y-3"><div className="h-3 w-36 rounded bg-slate-200" /><div className="h-9 w-64 rounded bg-slate-200" /><div className="h-4 w-80 max-w-full rounded bg-slate-200" /></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-48 rounded-2xl bg-white" />)}</div>
    </div>
  </main>;
}
