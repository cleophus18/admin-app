import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Building2, CircleCheck, Clock3, Plus, Radio, Shield, Wifi } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import { apiRequest } from '../lib/api.js';

const initialSummary = [
  { label: 'Total businesses', value: '—', foot: 'Across your platform', icon: Building2, tint: 'violet' },
  { label: 'Connected websites', value: '—', foot: 'Integration status', icon: Wifi, tint: 'blue' },
  { label: 'Events received', value: '—', foot: 'All-time activity', icon: Activity, tint: 'green' },
  { label: 'Needs attention', value: '—', foot: 'Review integrations', icon: Clock3, tint: 'amber' }
];

export default function PlatformDashboard() {
  const [businesses, setBusinesses] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/businesses')
      .then((result) => setBusinesses(result.businesses))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const connected = businesses.filter((business) => business.integration?.status === 'connected').length;
  const today = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const stats = initialSummary.map((item, index) => ({
    ...item,
    value: index === 0 ? businesses.length : index === 1 ? connected : index === 2 ? '—' : businesses.length - connected
  }));

  return (
    <AppShell active="Overview">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><div className="mb-2 text-xs font-medium text-slate-400">{today}</div><h1 className="text-[26px] font-semibold tracking-tight">Good morning <span aria-hidden="true">✦</span></h1><p className="mt-1.5 text-[13px] text-muted">Here’s what’s happening across your business ecosystem.</p></div>
        <Link to="/businesses/new" className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"><Plus size={15} /> Create business</Link>
      </div>
      {error && <div role="alert" className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, foot, icon: Icon, tint }) => <div key={label} className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{label}</span><div className={`grid h-8 w-8 place-items-center rounded-lg ${tint === 'violet' ? 'bg-violet-50 text-violet-600' : tint === 'blue' ? 'bg-blue-50 text-blue-600' : tint === 'green' ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'}`}><Icon size={16} /></div></div><div className="mt-4 text-[27px] font-semibold tracking-tight">{loading ? '…' : value}</div><div className="mt-1 text-[11px] text-slate-400">{foot}</div></div>)}
      </div>
      <div className="mt-8 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section className="overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-card">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold">Your businesses</h2><p className="mt-1 text-[11px] text-slate-400">A snapshot of each workspace</p></div><Link to="/businesses" className="text-xs font-semibold text-brand hover:text-indigo-700">View all <ArrowUpRight size={13} className="ml-1 inline" /></Link></div>
          {loading ? <div className="p-8 text-center text-xs text-slate-400">Loading businesses…</div> : businesses.length === 0 ? <div className="px-5 py-12 text-center"><div className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-brand"><Building2 size={20} /></div><div className="mt-3 text-sm font-semibold">Your platform starts here</div><p className="mx-auto mt-1 max-w-xs text-xs leading-5 text-slate-400">Create your first business workspace and connect its website when you’re ready.</p><Link to="/businesses/new" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand">Create a business <ArrowUpRight size={13} /></Link></div> : <div className="divide-y divide-slate-100">{businesses.slice(0, 5).map((business) => <Link key={business.id} to={`/business/${business.id}`} className="flex items-center gap-3 px-5 py-4 transition hover:bg-slate-50/70"><div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600"><Building2 size={16} /></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold">{business.name}</div><div className="mt-1 truncate text-[10px] text-slate-400">{business.category || 'General'}{business.websiteUrl ? ` · ${business.websiteUrl}` : ''}</div></div><span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium ${business.integration?.status === 'connected' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}><span className={`h-1.5 w-1.5 rounded-full ${business.integration?.status === 'connected' ? 'bg-emerald-500' : 'bg-slate-400'}`} />{business.integration?.status || 'disconnected'}</span><ArrowUpRight size={14} className="text-slate-300" /></Link>)}</div>}
        </section>
        <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card">
          <div className="flex items-start justify-between"><div><h2 className="text-sm font-semibold">Platform activity</h2><p className="mt-1 text-[11px] text-slate-400">Recent events and system updates</p></div><span className="rounded-md bg-slate-50 p-1.5 text-slate-400"><Radio size={15} /></span></div>
          <div className="mt-6 rounded-xl border border-dashed border-slate-200 px-4 py-9 text-center"><div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-slate-50 text-slate-400"><Activity size={17} /></div><div className="mt-3 text-xs font-semibold text-slate-700">Activity will appear here</div><p className="mx-auto mt-1 max-w-[220px] text-[10px] leading-5 text-slate-400">Website events and account changes will be collected as businesses get connected.</p></div>
          <div className="mt-5 flex items-center gap-2 rounded-lg bg-emerald-50/70 p-3"><CircleCheck size={15} className="text-emerald-600" /><span className="text-[10px] font-medium text-emerald-800">Platform API online</span><span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-500" /></div>
          <div className="mt-3 flex items-center gap-2 text-[10px] text-slate-400"><Shield size={13} /> Role-based access controls enabled</div>
        </section>
      </div>
    </AppShell>
  );
}
