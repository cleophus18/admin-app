import { useState } from 'react';
import { Navigate } from 'react-router-dom';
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
  const { user, profile, profileError, signIn, signUp, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  if (user && profile) return <Navigate to={profile.role === 'super_admin' ? '/' : `/business/${profile.businessId}`} replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      if (creatingAccount) {
        if (password !== confirmPassword) {
          setError('The passwords do not match.');
          return;
        }
        await signUp(email.trim(), password);
        setPassword('');
        setConfirmPassword('');
        setCreatingAccount(false);
        setNotice('Your Firebase account was created. ORBIT access is not automatic; a platform administrator must provision your role and business before you can sign in.');
      } else {
        await signIn(email.trim(), password);
      }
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
          <div className="text-[26px] font-semibold tracking-tight">{creatingAccount ? 'Create your account' : 'Welcome back'}</div>
          <p className="mt-2 text-sm text-muted">{creatingAccount ? 'Create an email and password with Firebase.' : 'Sign in to your private workspace.'}</p>
          {!firebaseConfigured && <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">Firebase client settings are missing. Copy <code>frontend/.env.example</code> to <code>frontend/.env</code> and configure your project.</div>}
          {(error || profileError) && <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">{error || profileError}</div>}
          {notice && <div role="status" className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{notice}</div>}
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email address</span><input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="form-input" /></label>
            <div className="block"><div className="mb-2 flex items-center justify-between text-xs font-semibold text-slate-700"><label htmlFor="login-password">Password</label>{!creatingAccount && <button type="button" disabled={resettingPassword || !firebaseConfigured} onClick={handlePasswordReset} className="font-medium text-brand hover:text-indigo-700 disabled:opacity-60">{resettingPassword ? 'Sending reset email…' : 'Forgot password?'}</button>}</div><input id="login-password" required type="password" autoComplete={creatingAccount ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={creatingAccount ? 'Create a password' : 'Enter your password'} className="form-input" /></div>
            {creatingAccount && <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Confirm password</span><input required type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" className="form-input" /></label>}
            <button disabled={submitting || !firebaseConfigured} className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? <LoaderCircle size={17} className="animate-spin" /> : <>{creatingAccount ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></>}</button>
          </form>
          <div className="mt-6 text-center text-xs text-slate-500">{creatingAccount ? 'Creating a Firebase account does not grant ORBIT dashboard access.' : 'Access is provisioned by your platform administrator.'}</div>
          <div className="mt-4 border-t border-slate-100 pt-5 text-center text-xs text-slate-500">
            {creatingAccount ? 'Already have an account? ' : 'Need a new account? '}
            <button type="button" onClick={() => { setCreatingAccount(!creatingAccount); setError(''); setNotice(''); setPassword(''); setConfirmPassword(''); }} className="font-semibold text-brand hover:text-indigo-700">{creatingAccount ? 'Sign in' : 'Create account'}</button>
          </div>
        </div>
      </section>
    </div>
  );
}
