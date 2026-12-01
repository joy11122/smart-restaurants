export default function Loading() {
  return <main className="min-h-screen bg-slate-50 px-5 py-8 sm:px-8" aria-label="Loading page" aria-busy="true">
    <div className="mx-auto max-w-7xl animate-pulse space-y-8">
      <div className="h-14 rounded-2xl bg-white" />
      <div className="h-10 w-56 rounded-xl bg-slate-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <div key={index} className="h-32 rounded-2xl bg-white" />)}</div>
      <div className="h-72 rounded-2xl bg-white" />
    </div>
  </main>;
}
