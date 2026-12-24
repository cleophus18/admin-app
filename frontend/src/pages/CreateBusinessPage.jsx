import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, KeyRound, LoaderCircle, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import { apiBaseUrl, apiRequest } from '../lib/api.js';

const defaults = { name: '', description: '', category: '', websiteUrl: '', logoUrl: '', primaryColor: '#5145e5', adminName: '', adminEmail: '', temporaryPassword: '', features: ['activity'] };

export default function CreateBusinessPage() {
  const [form, setForm] = useState(defaults);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  function update(key, value) { setForm((current) => ({ ...current, [key]: value })); }
  function toggleFeature(feature) { update('features', form.features.includes(feature) ? form.features.filter((item) => item !== feature) : [...form.features, feature]); }
  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const created = await apiRequest('/businesses', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name,
          description: form.description,
          category: form.category || 'General',
          websiteUrl: form.websiteUrl,
          branding: { logoUrl: form.logoUrl, primaryColor: form.primaryColor },
          features: form.features,
          admin: { displayName: form.adminName, email: form.adminEmail, temporaryPassword: form.temporaryPassword }
        })
      });
      setResult(created);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (result) return (
    <AppShell active="Businesses" businessName="Business created">
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-9">
        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600"><Check size={22} /></div>
        <h1 className="mt-5 text-2xl font-semibold">Workspace is ready</h1>
        <p className="mt-2 text-sm leading-6 text-muted"><strong>{result.business.name}</strong> and its administrator account have been created. Save the integration secret now; it will not be shown again.</p>
        <p role={result.emailSent ? 'status' : 'alert'} className={`mt-3 text-xs ${result.emailSent ? 'text-emerald-700' : 'text-amber-800'}`}>{result.emailSent ? 'A welcome email with email-verification and password-setup links was sent to the administrator.' : 'The account was created, but welcome email delivery failed. Configure the backend email provider and send the invitation before production use.'}</p>
        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-amber-900"><KeyRound size={15} /> Website integration secret</div><code className="mt-3 block break-all rounded-lg bg-white/80 p-3 text-xs text-slate-700">{result.integrationSecret}</code><button onClick={() => navigator.clipboard.writeText(result.integrationSecret)} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900"><Copy size={13} /> Copy secret</button></div>
        <div className="mt-4 rounded-xl bg-slate-50 p-4 text-xs leading-6 text-slate-600"><div><strong>Administrator:</strong> {result.administrator.email}</div><div><strong>Business ID:</strong> {result.business.id}</div><div><strong>Webhook:</strong> POST {apiBaseUrl}/integrations/{result.business.id}/events</div></div>
        <button onClick={() => navigate(`/business/${result.business.id}`)} className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-xs font-semibold text-white">Open workspace <ArrowRight size={14} /></button>
      </div>
    </AppShell>
  );

  return (
    <AppShell active="Businesses" businessName="Create business">
      <Link to="/businesses" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand"><ArrowLeft size={14} /> Back to businesses</Link>
      <div className="mt-5"><div className="text-xs font-medium text-slate-400">New workspace</div><h1 className="mt-1 text-[26px] font-semibold tracking-tight">Create a business</h1><p className="mt-1.5 text-[13px] text-muted">Set up its identity, administrator and starting features.</p></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
      <form onSubmit={submit} className="mt-6 grid gap-5 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card sm:p-6"><h2 className="text-sm font-semibold">Business details</h2><p className="mt-1 text-[11px] text-slate-400">Flexible identity settings; no industry-specific fields are required.</p><div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2"><span className="form-label">Business name *</span><input required maxLength={120} value={form.name} onChange={(e) => update('name', e.target.value)} placeholder="e.g. Northstar Studio" className="form-input" /></label>
            <label className="block sm:col-span-2"><span className="form-label">Description</span><textarea rows={3} maxLength={2000} value={form.description} onChange={(e) => update('description', e.target.value)} placeholder="A short overview of this business..." className="form-input resize-y" /></label>
            <label className="block"><span className="form-label">Category</span><input maxLength={80} value={form.category} onChange={(e) => update('category', e.target.value)} placeholder="General" className="form-input" /></label>
            <label className="block"><span className="form-label">Website address</span><input type="url" value={form.websiteUrl} onChange={(e) => update('websiteUrl', e.target.value)} placeholder="https://example.com" className="form-input" /></label>
          </div></section>
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card sm:p-6"><h2 className="text-sm font-semibold">Branding</h2><p className="mt-1 text-[11px] text-slate-400">Optional settings for a personalised workspace.</p><div className="mt-5 grid gap-4 sm:grid-cols-[1fr_170px]"><label className="block"><span className="form-label">Logo URL</span><input type="url" value={form.logoUrl} onChange={(e) => update('logoUrl', e.target.value)} placeholder="https://example.com/logo.png" className="form-input" /></label><label className="block"><span className="form-label">Brand color</span><div className="flex h-[42px] items-center gap-2 rounded-lg border border-slate-200 px-2"><input type="color" value={form.primaryColor} onChange={(e) => update('primaryColor', e.target.value)} className="h-7 w-9 cursor-pointer border-0 bg-transparent" /><span className="text-xs text-slate-500">{form.primaryColor}</span></div></label></div></section>
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card sm:p-6"><h2 className="text-sm font-semibold">Business administrator</h2><p className="mt-1 text-[11px] text-slate-400">An invitation-only account will be created and scoped to this business.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="block"><span className="form-label">Full name *</span><input required value={form.adminName} onChange={(e) => update('adminName', e.target.value)} className="form-input" /></label><label className="block"><span className="form-label">Email address *</span><input required type="email" value={form.adminEmail} onChange={(e) => update('adminEmail', e.target.value)} className="form-input" /></label>          <label className="block sm:col-span-2"><span className="form-label">Temporary password *</span><input required minLength={12} type="password" autoComplete="new-password" value={form.temporaryPassword} onChange={(e) => update('temporaryPassword', e.target.value)} placeholder="At least 12 characters" className="form-input" /><span className="mt-1.5 block text-[10px] text-slate-400">The administrator will receive a secure password-setup link; do not send passwords by email.</span></label></div></section>
        </div>
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card"><h2 className="text-sm font-semibold">Workspace features</h2><p className="mt-1 text-[11px] leading-5 text-slate-400">Choose modular starting points. These are configuration flags, not industry functionality.</p><div className="mt-4 space-y-2">{[['activity','Activity feed'],['analytics','Performance overview'],['notifications','Notifications'],['integrations','Website integrations']].map(([value,label])=><label key={value} className="flex cursor-pointer items-center gap-3 rounded-lg border border-slate-100 p-3 hover:bg-slate-50"><input type="checkbox" checked={form.features.includes(value)} onChange={()=>toggleFeature(value)} className="h-4 w-4 rounded border-slate-300 text-brand focus:ring-brand" /><span className="text-xs font-medium text-slate-700">{label}</span></label>)}</div></section>
          <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4"><div className="flex items-center gap-2 text-xs font-semibold text-blue-900"><ShieldCheck size={15} /> Secure by default</div><p className="mt-2 text-[11px] leading-5 text-blue-800/80">Business records and administrator access are linked server-side. Credentials are generated for secure website-to-platform events.</p></div>
          <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60">{submitting ? <><LoaderCircle size={15} className="animate-spin" /> Creating workspace…</> : <>Create business <ArrowRight size={14} /></>}</button>
          <div className="text-center text-[10px] leading-5 text-slate-400">The administrator will only have access to this business.</div>
        </div>
      </form>
    </AppShell>
  );
}
