import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, Building2, CheckCircle2, Globe2, Inbox, Mail, Radio, ShieldCheck, Wifi } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

function formatEnquiryDate(value) {
  let date;
  if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  } else if (Number.isFinite(value?.seconds) || Number.isFinite(value?._seconds)) {
    const seconds = value.seconds ?? value._seconds;
    const nanoseconds = value.nanoseconds ?? value._nanoseconds ?? 0;
    date = new Date(seconds * 1000 + nanoseconds / 1_000_000);
  }
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Date unavailable';
}

export default function BusinessDashboard() {
  const { businessId } = useParams();
  const { profile } = useAuth();
  const [business, setBusiness] = useState(null);
  const [events, setEvents] = useState([]);
  const [enquiries, setEnquiries] = useState([]);
  const [enquiriesError, setEnquiriesError] = useState('');
  const [enquiriesLoading, setEnquiriesLoading] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setEnquiries([]);
    setEnquiriesError('');
    setEnquiriesLoading(true);

    Promise.all([
      apiRequest(`/businesses/${encodeURIComponent(businessId)}`),
      apiRequest(`/businesses/${encodeURIComponent(businessId)}/events`)
    ]).then(([businessResult, eventResult]) => {
      if (active) { setBusiness(businessResult.business); setEvents(eventResult.events); }
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });

    apiRequest(`/businesses/${encodeURIComponent(businessId)}/enquiries?limit=100`)
      .then((result) => { if (active) setEnquiries(result.enquiries ?? []); })
      .catch((err) => { if (active) setEnquiriesError(err.message); })
      .finally(() => { if (active) setEnquiriesLoading(false); });

    return () => { active = false; };
  }, [businessId]);

  if (loading) return <AppShell><div className="py-16 text-center text-sm text-muted">Loading workspace…</div></AppShell>;
  if (error) return <AppShell><div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error}</div></AppShell>;
  if (!business) return null;

  const isSuperAdmin = profile?.role === 'super_admin';
  return (
    <AppShell businessName={business.name}>
      {isSuperAdmin && <Link to="/" className="mb-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-brand"><ArrowUpRight size={13} className="rotate-[225deg]" /> Back to platform</Link>}
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div className="flex items-center gap-3.5"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-violet-50" style={{ color: business.branding?.primaryColor || '#5145e5' }}>{business.branding?.logoUrl ? <img src={business.branding.logoUrl} alt="" className="h-full w-full object-cover" /> : <Building2 size={21} />}</div><div><div className="text-xs font-medium text-slate-400">{business.category || 'Business workspace'}</div><h1 className="mt-1 text-[25px] font-semibold tracking-tight" style={{ color: business.branding?.primaryColor || undefined }}>{business.name}</h1></div></div>{business.websiteUrl && <a href={business.websiteUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-xs font-medium text-brand"><Globe2 size={14} /> Visit website <ArrowUpRight size={13} /></a>}</div>
      {business.description && <p className="mt-4 max-w-2xl text-sm leading-6 text-muted">{business.description}</p>}
      <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Workspace status', business.status, Building2], ['Website integration', business.integration?.status || 'disconnected', Wifi], ['Recent events', events.length, Activity], ['Enabled features', business.features?.length || 0, CheckCircle2]].map(([label,value,Icon])=><div key={label} className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card"><div className="flex items-center justify-between text-xs font-medium text-slate-500">{label}<Icon size={16} className="text-slate-400" /></div><div className="mt-3 text-xl font-semibold capitalize">{value}</div></div>)}</div>
      <div className="mt-6 grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-card"><div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="text-sm font-semibold">Recent activity</h2><p className="mt-1 text-[11px] text-slate-400">Events received from your connected website</p></div><span className="rounded-md bg-slate-50 p-1.5 text-slate-400"><Radio size={15} /></span></div>{events.length === 0 ? <div className="px-5 py-12 text-center"><Activity className="mx-auto text-slate-300" size={22} /><div className="mt-3 text-xs font-semibold">No activity yet</div><p className="mt-1 text-[10px] text-slate-400">New website events will appear here when received.</p></div> : <div className="divide-y divide-slate-100">{events.map((event) => <div key={event.id} className="flex items-center gap-3 px-5 py-4"><div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600"><Activity size={15} /></div><div className="min-w-0 flex-1"><div className="truncate text-xs font-semibold">{event.type}</div><div className="mt-1 text-[10px] text-slate-400">Event ID: {event.id}</div></div><span className="text-[10px] text-slate-400">{event.occurredAt ? new Date(event.occurredAt).toLocaleString() : 'Received'}</span></div>)}</div>}</section>
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card"><h2 className="text-sm font-semibold">Website integration</h2><p className="mt-1 text-[11px] text-slate-400">Secure event delivery status</p><div className={`mt-4 flex items-center gap-3 rounded-lg p-3 ${business.integration?.status === 'connected' ? 'bg-emerald-50/70' : 'bg-amber-50/70'}`}><span className={`grid h-8 w-8 place-items-center rounded-lg bg-white ${business.integration?.status === 'connected' ? 'text-emerald-600' : 'text-amber-600'}`}><Wifi size={15} /></span><div><div className={`text-xs font-semibold capitalize ${business.integration?.status === 'connected' ? 'text-emerald-800' : 'text-amber-800'}`}>{business.integration?.status || 'disconnected'}</div><div className={`mt-0.5 text-[10px] ${business.integration?.status === 'connected' ? 'text-emerald-700' : 'text-amber-700'}`}>{business.integration?.status === 'connected' ? 'First website event received' : 'Waiting for the first signed event'}</div></div></div><div className="mt-4 flex items-start gap-2 text-[10px] leading-5 text-slate-400"><ShieldCheck size={13} className="mt-0.5 shrink-0" /> Credentials are stored server-side. Never place signing secrets in public website code.</div></section>
          <section className="rounded-xl border border-slate-200/70 bg-white p-5 shadow-card"><h2 className="text-sm font-semibold">Your workspace</h2><div className="mt-4 space-y-3">{(business.features || []).map((feature) => <div key={feature} className="flex items-center gap-2 text-xs text-slate-600"><CheckCircle2 size={14} className="text-emerald-500" /><span className="capitalize">{feature.replaceAll('_', ' ')}</span></div>)}{!business.features?.length && <div className="text-xs text-slate-400">No optional features enabled.</div>}</div><div className="mt-4 border-t border-slate-100 pt-3 text-[10px] text-slate-400">Business ID: {business.id}</div></section>
        </div>
      </div>
      <section className="mt-6 overflow-hidden rounded-xl border border-slate-200/70 bg-white shadow-card">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">Enquiries</h2>
            <p className="mt-1 text-[11px] text-slate-400">Messages submitted by visitors to your website</p>
          </div>
          <div className="flex gap-2 text-[11px]">
            <span className="rounded-full bg-slate-100 px-3 py-1.5 font-medium text-slate-600">
              Total <strong className="ml-1 text-slate-900">{enquiries.length}</strong>
            </span>
            <span className="rounded-full bg-violet-50 px-3 py-1.5 font-medium text-violet-700">
              New <strong className="ml-1">{enquiries.filter((enquiry) => enquiry.status === 'new').length}</strong>
            </span>
          </div>
        </div>
        {enquiriesLoading ? (
          <div className="px-5 py-10 text-center text-xs text-slate-400">Loading enquiries…</div>
        ) : enquiriesError ? (
          <div role="alert" className="m-5 rounded-lg border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
            Enquiries could not be loaded: {enquiriesError}
          </div>
        ) : enquiries.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Inbox className="mx-auto text-slate-300" size={24} />
            <div className="mt-3 text-xs font-semibold">No enquiries yet</div>
            <p className="mt-1 text-[10px] text-slate-400">New messages sent through your website will appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {enquiries.map((enquiry) => (
              <article key={enquiry.id} className="px-5 py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                      <Mail size={15} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-xs font-semibold">{enquiry.subject || 'No subject'}</h3>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {enquiry.name || 'Unknown sender'}
                        {enquiry.email && <span className="text-slate-400"> · {enquiry.email}</span>}
                      </div>
                      <p className="mt-3 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                        {enquiry.message || 'No message provided.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 pl-11 sm:pl-0">
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-medium capitalize ${
                      enquiry.status === 'new' ? 'bg-violet-50 text-violet-700' : 'bg-slate-100 text-slate-600'
                    }`}>
                      {enquiry.status || 'new'}
                    </span>
                    <time className="text-[10px] text-slate-400">{formatEnquiryDate(enquiry.createdAt)}</time>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </AppShell>
  );
}
