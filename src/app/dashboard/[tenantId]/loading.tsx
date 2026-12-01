export default function WorkspaceLoading() {
  return <main className="min-h-screen bg-slate-50 p-4 sm:p-6" aria-label="Loading restaurant workspace" aria-busy="true">
    <div className="mx-auto grid max-w-[1600px] gap-5 lg:grid-cols-[250px_minmax(0,1fr)] animate-pulse">
      <aside className="hidden min-h-[80vh] rounded-2xl bg-white p-5 lg:block"><div className="h-8 w-36 rounded bg-slate-200" /><div className="mt-10 space-y-4">{Array.from({ length: 7 }, (_, index) => <div key={index} className="h-10 rounded-lg bg-slate-100" />)}</div></aside>
      <section className="space-y-6"><div className="h-14 rounded-2xl bg-white" /><div className="space-y-3"><div className="h-3 w-40 rounded bg-slate-200" /><div className="h-9 w-64 rounded bg-slate-200" /></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-36 rounded-2xl bg-white" />)}</div><div className="grid gap-5 xl:grid-cols-2"><div className="h-72 rounded-2xl bg-white" /><div className="h-72 rounded-2xl bg-white" /></div></section>
    </div>
  </main>;
}
