import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Building2, ChevronDown, Command, LogOut, Menu, Plus, Settings, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';

export default function AppShell({ children, active = 'Overview', businessName = 'Platform overview' }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isSuperAdmin = profile?.role === 'super_admin';

  const nav = isSuperAdmin
    ? [{ label: 'Overview', icon: Activity, path: '/' }, { label: 'Businesses', icon: Building2, path: '/businesses' }]
    : [{ label: 'Overview', icon: Activity, path: `/business/${profile?.businessId}` }];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {mobileOpen && <button className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-slate-200/80 bg-white transition-transform lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[76px] items-center gap-3 border-b border-slate-100 px-6">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Command size={19} /></div>
          <div><div className="text-[15px] font-bold tracking-tight">ORBIT<span className="text-brand">.</span></div><div className="text-[10px] font-semibold uppercase tracking-[.13em] text-slate-400">Business platform</div></div>
          <button onClick={() => setMobileOpen(false)} className="ml-auto text-slate-400 lg:hidden" aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="px-4 pt-6">
          <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.13em] text-slate-400">{isSuperAdmin ? 'Platform' : 'Workspace'}</div>
          {nav.map(({ label, icon: Icon, path }) => (
            <button key={label} onClick={() => { navigate(path); setMobileOpen(false); }} className={`mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium transition ${active === label ? 'bg-brand/[.07] text-brand' : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'}`}>
              <Icon size={17} strokeWidth={1.8} />{label}
              {label === 'Businesses' && <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-400">All</span>}
            </button>
          ))}
          {isSuperAdmin && <button onClick={() => navigate('/businesses/new')} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"><Plus size={17} />Create business</button>}
        </div>
        <div className="mt-auto border-t border-slate-100 p-4">
          <div className="mb-3 rounded-xl bg-slate-50 p-3">
            <div className="flex items-center gap-2"><ShieldCheck size={15} className="text-emerald-600" /><span className="text-[11px] font-semibold text-slate-700">Secure workspace</span></div>
            <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">Your access is protected by role-based permissions.</p>
          </div>
          <div className="flex items-center gap-2.5 px-1">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{(profile?.displayName || profile?.email || 'U').slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold">{profile?.displayName || profile?.email}</div><div className="text-[10px] capitalize text-slate-400">{profile?.role?.replace('_', ' ')}</div></div>
            <button onClick={async () => { await signOut(); navigate('/login'); }} className="text-slate-400 hover:text-rose-600" aria-label="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>
      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-[76px] items-center justify-between border-b border-slate-200/70 bg-white/90 px-5 backdrop-blur-md md:px-8">
          <div className="flex items-center gap-3">
            <button className="text-slate-500 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={21} /></button>
            <div className="text-[13px] text-slate-400">Workspace <span className="px-1.5 text-slate-300">/</span><span className="font-semibold text-slate-700">{businessName}</span></div>
          </div>
          <div className="flex items-center gap-2">
            <button className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-500 sm:flex"><Settings size={14} /> Settings <ChevronDown size={13} /></button>
            <div className="grid h-8 w-8 place-items-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">{(profile?.displayName || profile?.email || 'U').slice(0, 1).toUpperCase()}</div>
          </div>
        </header>
        <main className="mx-auto max-w-[1440px] px-5 py-7 md:px-8 md:py-9">{children}</main>
      </div>
    </div>
  );
}
