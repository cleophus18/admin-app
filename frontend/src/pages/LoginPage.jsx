import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, Command, LoaderCircle, LockKeyhole } from 'lucide-react';
import { useAuth } from '../auth/AuthContext.jsx';
import { firebaseConfigured } from '../lib/firebase.js';

function getAuthErrorMessage(error) {
  if (error.code === 'auth/invalid-credential') {
    return 'Firebase could not verify this email and password. Check your password or use Forgot password to reset it.';
  }
  if (error.code === 'auth/email-already-in-use') {
    return 'An account already exists for this email. Sign in or use Forgot password to reset it.';
  }
  if (error.code === 'auth/weak-password') {
    return 'Choose a stronger password with at least 6 characters.';
  }
  if (error.code === 'auth/invalid-email') {
    return 'Enter a valid email address.';
  }
  if (error.code === 'auth/operation-not-allowed') {
    return 'Email and password accounts are not enabled for this Firebase project.';
  }
  if (error.code === 'auth/too-many-requests') {
    return 'Too many sign-in attempts. Wait a few minutes before trying again.';
  }
  if (error.code === 'auth/network-request-failed') {
    return 'Could not reach Firebase Authentication. Check your internet connection and try again.';
  }
  return error.message || 'Unable to sign in.';
}

export default function LoginPage() {
  const { user, profile, profileError, signIn, resetPassword } = useAuth();
  const location = useLocation();
  const [email, setEmail] = useState(location.state?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [adminLevel, setAdminLevel] = useState('');

  if (user && profile) return <Navigate to={profile.role === 'super_admin' ? '/' : `/business/${profile.businessId}`} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (!adminLevel) {
        setError('Choose whether you are signing in as a Super administrator or Business administrator.');
        return;
      }
      await signIn(email.trim(), password, adminLevel);
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePasswordReset() {
    const address = email.trim();
    if (!address) {
      setError('Enter your email address first, then choose Forgot password.');
      setNotice('');
      return;
    }

    setError('');
    setNotice('');
    setResettingPassword(true);
    try {
      await resetPassword(address);
      setNotice('If an account exists for this email, Firebase has sent a password reset link.');
    } catch (resetError) {
      setError(getAuthErrorMessage(resetError));
    } finally {
      setResettingPassword(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_.92fr]">
      <section className="relative hidden overflow-hidden bg-[#191c35] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-[490px] w-[490px] rounded-full border border-white/[.07]" />
        <div className="absolute -right-16 -top-16 h-[360px] w-[360px] rounded-full border border-white/[.07]" />
        <div className="relative flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-white text-brand"><Command size={20} /></div><div className="text-lg font-bold">ORBIT<span className="text-violet-300">.</span></div></div>
        <div className="relative max-w-[470px] pb-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.05] px-3 py-1.5 text-[11px] text-violet-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Your businesses, in sync</div>
          <h1 className="text-[42px] font-semibold leading-[1.14] tracking-[-.04em]">One clear view of <span className="text-violet-300">every business.</span></h1>
          <p className="mt-5 max-w-[390px] text-sm leading-7 text-slate-400">A calm, connected workspace to manage your business ecosystem — built to grow with you.</p>
          <div className="mt-9 flex items-center gap-3"><div className="flex -space-x-2">{['bg-orange-300','bg-teal-300','bg-blue-300','bg-pink-300'].map((color, i) => <div key={i} className={`h-8 w-8 rounded-full border-2 border-[#191c35] ${color}`} />)}</div><span className="text-xs text-slate-400">Your teams, working together</span></div>
        </div>
        <div className="relative text-[11px] text-slate-500">A private management platform for your business network.</div>
      </section>
      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[390px]">
          <div className="mb-9 flex items-center gap-2 lg:hidden"><div className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-white"><Command size={18} /></div><span className="font-bold">ORBIT.</span></div>
          <div className="mb-8 grid h-12 w-12 place-items-center rounded-2xl bg-brand/[.08] text-brand"><LockKeyhole size={21} /></div>
          <div className="text-[26px] font-semibold tracking-tight">Welcome back</div>
          <p className="mt-2 text-sm text-muted">Sign in to your private workspace.</p>
          {!firebaseConfigured && <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Firebase client settings are missing. Copy <code>frontend/.env.example</code> to <code>frontend/.env</code> and configure your project.</div>}
          {(error || profileError) && <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error || profileError}</div>}
          {notice && <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</div>}
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <fieldset>
              <legend className="mb-2 block text-xs font-semibold text-slate-700">Administrator level</legend>
              <div className="grid grid-cols-2 gap-3">
                <label className={`cursor-pointer rounded-lg border p-3 transition ${adminLevel === 'super_admin' ? 'border-brand bg-brand/[.05] ring-2 ring-brand/10' : 'border-slate-200 hover:border-slate-300'}`}>
                  <input type="radio" name="adminLevel" value="super_admin" checked={adminLevel === 'super_admin'} onChange={(event) => setAdminLevel(event.target.value)} className="sr-only" />
                  <span className="block text-xs font-semibold text-slate-800">Super admin</span>
                  <span className="mt-1 block text-[10px] leading-4 text-slate-500">Manage the whole platform</span>
                </label>
                <label className={`cursor-pointer rounded-lg border p-3 transition ${adminLevel === 'business_admin' ? 'border-brand bg-brand/[.05] ring-2 ring-brand/10' : 'border-slate-200 hover:border-slate-300'}`}>
                  <input type="radio" name="adminLevel" value="business_admin" checked={adminLevel === 'business_admin'} onChange={(event) => setAdminLevel(event.target.value)} className="sr-only" />
                  <span className="block text-xs font-semibold text-slate-800">Business admin</span>
                  <span className="mt-1 block text-[10px] leading-4 text-slate-500">Manage one business</span>
                </label>
              </div>
            </fieldset>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email address</span><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="form-input" /></label>
            <div className="block"><div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700"><label htmlFor="login-password">Password</label><button type="button" disabled={resettingPassword || !firebaseConfigured} onClick={handlePasswordReset} className="font-medium text-brand hover:text-indigo-700 disabled:opacity-60">{resettingPassword ? 'Sending reset email…' : 'Forgot password?'}</button></div><input id="login-password" required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" className="form-input" /></div>
            <button disabled={submitting || !firebaseConfigured} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? <LoaderCircle size={17} className="animate-spin" /> : <>Sign in <ArrowRight size={16} /></>}</button>
          </form>
          <div className="mt-6 text-center text-xs text-slate-500">Access is provisioned by your platform administrator.</div>
          <div className="mt-4 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">First time setting up ORBIT? <Link to="/setup" className="font-semibold text-brand hover:text-indigo-700">Set up the initial super admin</Link></div>
        </div>
      </section>
    </div>
  );
}
