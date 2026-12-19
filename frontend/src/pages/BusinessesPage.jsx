import { useEffect, useState } from 'react';
import { ArrowUpRight, Building2, Globe2, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import { apiRequest } from '../lib/api.js';

export default function BusinessesPage() {
  const [businesses, setBusinesses] = useState([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/businesses').then((result) => setBusinesses(result.businesses)).catch((err) => setError(err.message));
  }, []);

  const filtered = businesses.filter((business) => `${business.name} ${business.category}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <AppShell active="Businesses" businessName="Businesses">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><div className="text-xs font-medium text-slate-400">Manage your ecosystem</div><h1 className="mt-2 text-[26px] font-semibold tracking-tight">Businesses</h1><p className="mt-1.5 text-[13px] text-muted">Each business has its own private workspace and integrations.</p></div><Link to="/businesses/new" className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white"><Plus size={15} /> Create business</Link></div>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3"><div className="relative w-full max-w-sm"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search businesses..." className="form-input pl-9" /></div><span className="text-xs text-slate-400">{businesses.length} {businesses.length === 1 ? 'business' : 'businesses'}</span></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((business) => <Link key={business.id} to={`/business/${business.id}`} className="group rounded-xl border border-slate-200/70 bg-white p-5 shadow-card transition hover:-translate-y-0.5 hover:border-violet-200"><div className="flex items-start justify-between"><div className="grid h-11 w-11 place-items-center overflow-hidden rounded-xl bg-violet-50 text-brand">{business.branding?.logoUrl ? <img src={business.branding.logoUrl} alt="" className="h-full w-full object-cover" /> : <Building2 size={19} />}</div><ArrowUpRight size={16} className="text-slate-300 transition group-hover:text-brand" /></div><h2 className="mt-4 text-sm font-semibold">{business.name}</h2><p className="mt-1 line-clamp-2 min-h-9 text-xs leading-5 text-slate-400">{business.description || 'No description provided.'}</p><div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3"><span className="rounded-md bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-500">{business.category || 'General'}</span><span className="flex items-center gap-1.5 text-[10px] text-slate-500"><span className={`h-1.5 w-1.5 rounded-full ${business.integration?.status === 'connected' ? 'bg-emerald-500' : 'bg-slate-300'}`} />{business.integration?.status || 'disconnected'}</span></div>{business.websiteUrl && <div className="mt-3 flex items-center gap-1.5 truncate text-[10px] text-slate-400"><Globe2 size={12} />{business.websiteUrl}</div>}</Link>)}
        {!error && filtered.length === 0 && <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white p-12 text-center"><Building2 className="mx-auto text-slate-300" size={24} /><div className="mt-3 text-sm font-semibold">{query ? 'No matching businesses' : 'No businesses yet'}</div><p className="mt-1 text-xs text-slate-400">{query ? 'Try another search.' : 'Create the first workspace to get started.'}</p></div>}
      </div>
    </AppShell>
  );
}
