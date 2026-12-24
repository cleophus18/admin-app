import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, Command, LoaderCircle, LockKeyhole } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { apiBaseUrl, publicApiRequest } from '../lib/api.js';
import { firebaseConfigured } from '../lib/firebase.js';

export default function InitialAdminSetupPage() {
  const { user, profile } = useAuth();
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [createdUser, setCreatedUser] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user && profile) return <Navigate to={profile.role === 'super_admin' ? '/' : `/business/${profile.businessId}`} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const body = await publicApiRequest('/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({ email, displayName, password, setupKey })
      });

      setCreatedUser({ ...body.user, emailSent: body.emailSent });
      setEmail(body.user.email);
      setPassword('');
      setConfirmPassword('');
      setSetupKey('');
    } catch (requestError) {
      if (requestError instanceof TypeError) {
        setError(`Could not connect to the ORBIT API at ${apiBaseUrl}. Check your network connection and try again.`);
      } else {
        setError(requestError.message || 'Unable to set up the initial administrator.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_.92fr]">
      <section className="relative hidden overflow-hidden bg-[#191c35] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-[490px] w-[490px] rounded-full border border-white/[.07]" />
        <div className="absolute -right-16 -top-16 h-[360px] w-[360px] rounded-full border border-white/[.07]" />
        <div className="relative flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-brand"><Command size={20} /></div><div className="text-lg font-bold">ORBIT<span className="text-violet-300">.</span></div></div>
        <div className="relative max-w-[470px] pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.05] px-3 py-1.5 text-[11px] text-violet-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Secure first-time setup</div>
          <h1 className="text-[42px] font-semibold leading-[1.14] tracking-[-.04em]">Start with one <span className="text-violet-300">trusted administrator.</span></h1>
          <p className="mt-5 max-w-[390px] text-sm leading-7 text-slate-400">The server assigns the first account's role and saves its verified Firebase UID to the administrator profile.</p>
        </div>
        <div className="relative text-[11px] text-slate-500">The one-time setup key must be configured by your platform operator.</div>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-9 flex items-center gap-2 lg:hidden"><div className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Command size={18} /></div><span className="font-bold">ORBIT.</span></div>
          <div className="mb-8 grid h-12 w-12 place-items-center rounded-2xl bg-brand/[.08] text-brand"><LockKeyhole size={21} /></div>
          <div className="text-[26px] font-semibold tracking-tight">{createdUser ? 'Initial admin created' : 'Set up the initial super admin'}</div>
          <p className="mt-2 text-sm text-muted">{createdUser ? 'The account and its Firestore profile are ready.' : 'Create the first administrator account for this platform.'}</p>
          {!firebaseConfigured && <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Firebase client settings are missing. Configure the frontend Firebase project before creating the account.</div>}
          {error && <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error}</div>}

          {createdUser ? (
            <div className="mt-7 space-y-5">
              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-4">
                {[
                  ['Email', createdUser.email],
                  ['Firebase UID', createdUser.uid],
                  ['Display name', createdUser.displayName],
                  ['Role', createdUser.role],
                  ['Status', createdUser.status]
                ].map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[110px_1fr] gap-3 py-3 text-xs">
                    <dt className="font-semibold text-slate-500">{label}</dt>
                    <dd className="break-all font-medium text-slate-800">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs leading-5 text-slate-500">These values were saved to <code>userProfiles/{createdUser.uid}</code>. Role and status are assigned by the server.</p>
              <p role={createdUser.emailSent ? 'status' : 'alert'} className={`text-xs leading-5 ${createdUser.emailSent ? 'text-emerald-700' : 'text-amber-800'}`}>{createdUser.emailSent ? 'A welcome email with email-verification and password-setup links was sent.' : 'The account is ready, but email delivery was not available. Configure the backend email provider and send the setup links before production use.'}</p>
              <Link to="/sign-in" state={{ email: createdUser.email }} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">Continue to sign in <ArrowRight size={16} /></Link>
            </div>
          ) : (
            <>
              <div className="mt-5 rounded-lg border border-indigo-100 bg-indigo-50 p-3 text-xs leading-5 text-indigo-900">This is a one-time, server-protected setup. The Firebase UID is generated automatically; the server fixes the role to <strong>super_admin</strong> and status to <strong>active</strong>. A setup key must be configured on the backend.</div>
              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Display name</span><input required maxLength={120} autoComplete="name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Your name" className="form-input" /></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email address</span><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="form-input" /></label>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Role</span><input readOnly value="Super admin" className="form-input bg-slate-50" /></label>
                  <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Status</span><input readOnly value="Active" className="form-input bg-slate-50" /></label>
                </div>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">One-time setup key</span><input required type="password" autoComplete="off" value={setupKey} onChange={(event) => setSetupKey(event.target.value)} placeholder="Enter the key configured on the backend" className="form-input" /></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Password <span className="font-normal text-slate-500">(at least 12 characters)</span></span><input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Create a strong password" className="form-input" /></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Confirm password</span><input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the password again" className="form-input" /></label>
                <button disabled={submitting || !firebaseConfigured} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Create initial admin <ArrowRight size={16} /></>}</button>
              </form>
            </>
          )}

          <div className="mt-5 border-t border-slate-100 pt-5 text-center text-xs text-slate-500"><Link to="/sign-in" className="font-semibold text-brand hover:text-indigo-700">Back to sign in</Link></div>
        </div>
      </section>
    </div>
  );
}
