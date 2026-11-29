import Link from "next/link";
import { ArrowUpRight, ChefHat, ClipboardList, QrCode, Store } from "lucide-react";
import { auth, signOut } from "../../auth";
const modules = [
  { icon: QrCode, title: "QR ordering", description: "Guests browse a live menu and order directly from their table." },
  { icon: ChefHat, title: "Kitchen display", description: "Kitchen teams manage a real-time order queue." },
  { icon: ClipboardList, title: "Table billing", description: "Track active tables, orders, and bill settlement." },
  { icon: Store, title: "Restaurant workspace", description: "Manage branches, menus, tables, and staff." },
];
export default async function HomePage() {
  const session = await auth();
  async function handleSignOut() { "use server"; await signOut({ redirectTo: "/" }); }
  return <main className="min-h-screen overflow-hidden">
    <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 lg:px-8">
      <Link href="/" className="flex items-center gap-3" aria-label="Smart Restaurants home"><span className="grid size-10 place-items-center rounded-xl bg-slate-950 text-white"><Store size={20} aria-hidden="true" /></span><span className="font-semibold tracking-tight text-slate-950">smart restaurants</span></Link>
      <nav className="flex flex-wrap items-center gap-2" aria-label="Main navigation">
        {session?.user ? <><Link href="/dashboard" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Dashboard</Link>{session.user.platformRole === "admin" && <Link href="/platform-admin" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Platform admin</Link>}<form action={handleSignOut}><button className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800" type="submit">Sign out</button></form></> : <><Link href="/sign-in" className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Sign in</Link><Link href="/register" className="rounded-xl bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">Start free trial</Link></>}
      </nav>
    </header>
    <section className="mx-auto grid max-w-7xl gap-14 px-6 pb-20 pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:px-8 lg:pt-24">
      <div><p className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700"><span className="size-1.5 rounded-full bg-blue-600" />One connected restaurant platform</p>
        <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl">Great service starts with a <span className="text-blue-600">smarter flow.</span></h1>
        <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">QR ordering, kitchen operations, and table billing—connected in one simple workspace for restaurants and cafés across Bangladesh.</p>
        <div className="mt-9 flex flex-wrap items-center gap-3">{session?.user ? <Link href="/dashboard" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Open dashboard <ArrowUpRight size={16} aria-hidden="true" /></Link> : <><Link href="/register" className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800">Create restaurant account <ArrowUpRight size={16} aria-hidden="true" /></Link><Link href="/sign-in" className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Sign in</Link></>}<span className="text-sm text-slate-500">Bangla · English · Banglish · ৳ BDT</span></div>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-200/70 sm:p-7">
        <div className="flex items-center justify-between border-b border-slate-100 pb-5"><div><p className="text-sm font-semibold text-slate-900">Restaurant overview</p><p className="mt-1 text-xs text-slate-500">Workspace preview</p></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Concept preview</span></div>
        <div className="grid grid-cols-2 gap-3 py-5">{[["Active tables","08"],["Open orders","12"],["Kitchen queue","05"],["Today's sales","৳ 24,850"]].map(([label,value])=><div key={label} className="rounded-2xl bg-slate-50 p-4"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">{value}</p></div>)}</div>
        <div className="rounded-2xl bg-slate-950 p-5 text-white"><div className="flex items-center justify-between"><p className="text-sm font-semibold">Kitchen activity</p><span className="text-xs text-slate-400">Illustrative</span></div><div className="mt-4 space-y-3">{[["Table 04 · 2 items","Preparing","bg-amber-400"],["Table 08 · 4 items","New order","bg-blue-400"],["Table 02 · 1 item","Ready","bg-emerald-400"]].map(([name,status,dot])=><div key={name} className="flex items-center justify-between rounded-xl bg-white/10 px-3 py-3"><span className="text-sm text-slate-100">{name}</span><span className="flex items-center gap-2 text-xs text-slate-300"><span className={`size-2 rounded-full ${dot}`} />{status}</span></div>)}</div></div>
      </div>
    </section>
    <section id="platform" className="border-t border-slate-200 bg-white py-20"><div className="mx-auto max-w-7xl px-6 lg:px-8"><div className="max-w-2xl"><p className="text-sm font-semibold text-blue-600">THE PLATFORM</p><h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">Every team, working in sync.</h2><p className="mt-4 leading-7 text-slate-600">A modular foundation designed to grow from a single café to a multi-branch restaurant group.</p></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{modules.map(({icon:Icon,title,description})=><article key={title} className="rounded-2xl border border-slate-200 p-5 transition hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-200/60"><span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><Icon size={21} aria-hidden="true" /></span><h3 className="mt-5 font-semibold text-slate-950">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p></article>)}</div></div></section>
    <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 py-7 text-xs text-slate-500 lg:px-8"><span>© {new Date().getFullYear()} Smart Restaurants</span><span>Made for hospitality teams in Bangladesh · Asia/Dhaka</span></footer>
  </main>;
}
