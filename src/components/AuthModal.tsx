import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MailCheck, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  checkBgmiIdAvailable,
  checkUsernameAvailable,
  completePlayerRegistration,
} from '../lib/firestore-service';
import {
  checkRateLimit,
  generateCaptchaChallenge,
  isDisposableEmail,
  isValidEmail,
  LIMITS,
  PATTERNS,
} from '../lib/validation';
import { extractFriendlyError } from '../lib/firebase';
import { BannerNotice } from './UiPrimitives';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type AuthTab = 'login' | 'register' | 'forgot';

export const AuthModal: React.FC<AuthModalProps> = ({ open, onClose, onSuccess }) => {
  const {
    firebaseUser,
    needsEmailVerification,
    needsOnboarding,
    settings,
    signInWithGoogle,
    registerWithEmail,
    loginWithEmail,
    requestPasswordReset,
    sendVerificationEmailAgain,
    recheckEmailVerification,
    refreshProfile,
    signOut,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Onboarding state
  const [username, setUsername] = useState('');
  const [bgmiName, setBgmiName] = useState('');
  const [bgmiId, setBgmiId] = useState('');
  const [captcha, setCaptcha] = useState(() => generateCaptchaChallenge());
  const [captchaInput, setCaptchaInput] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (open) {
      setError('');
      setNotice('');
      setCaptcha(generateCaptchaChallenge());
      setCaptchaInput('');
    }
  }, [open, tab]);

  if (!open) return null;

  const refreshCaptcha = () => {
    setCaptcha(generateCaptchaChallenge());
    setCaptchaInput('');
  };

  const handleGoogle = async () => {
    const rl = checkRateLimit('google_auth', 6, 60_000);
    if (!rl.allowed) {
      setError(`Too many attempts. Please wait ${rl.waitSeconds}s.`);
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await signInWithGoogle();
      // If user already has profile, AuthContext updates and modal closes if done
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const rl = checkRateLimit('login', 5, 60_000);
    if (!rl.allowed) {
      setError(`Rate limit reached. Please wait ${rl.waitSeconds}s before retrying.`);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.registrationsEnabled) {
      setError('New player registrations are temporarily paused by the administrator.');
      return;
    }
    const rl = checkRateLimit('register', 4, 60_000);
    if (!rl.allowed) {
      setError(`Too many registration attempts. Please wait ${rl.waitSeconds}s.`);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (isDisposableEmail(email)) {
      setError('Temporary or disposable email domains are blocked. Please use a permanent email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (captchaInput.trim() !== captcha.answer) {
      setError('Verification challenge answer is incorrect. Please try again.');
      refreshCaptcha();
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await registerWithEmail(email, password);
      setNotice('Account created. A verification link has been sent to your email.');
    } catch (err) {
      setError(extractFriendlyError(err));
      refreshCaptcha();
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    const rl = checkRateLimit('forgot', 3, 60_000);
    if (!rl.allowed) {
      setError(`Please wait ${rl.waitSeconds}s before requesting another reset email.`);
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await requestPasswordReset(email);
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (!settings.registrationsEnabled) {
      setError('New player registrations are temporarily paused by the administrator.');
      return;
    }
    const rl = checkRateLimit('onboarding', 5, 60_000);
    if (!rl.allowed) {
      setError(`Too many attempts. Please wait ${rl.waitSeconds}s.`);
      return;
    }
    const u = username.trim();
    const bName = bgmiName.trim();
    const bId = bgmiId.trim();

    if (u.length < LIMITS.usernameMin || u.length > LIMITS.usernameMax || !PATTERNS.username.test(u)) {
      setError('Username must be 3–24 characters using letters, numbers, or underscores only.');
      return;
    }
    if (bName.length < LIMITS.bgmiNameMin || bName.length > LIMITS.bgmiNameMax) {
      setError('BGMI In-Game Name must be 2–32 characters.');
      return;
    }
    if (bId.length < LIMITS.bgmiIdMin || bId.length > LIMITS.bgmiIdMax || !PATTERNS.bgmiId.test(bId)) {
      setError('BGMI Character ID must be 6–16 digits.');
      return;
    }
    if (captchaInput.trim() !== captcha.answer) {
      setError('Human verification challenge answer is incorrect.');
      refreshCaptcha();
      return;
    }
    if (firebaseUser.email && isDisposableEmail(firebaseUser.email)) {
      setError('Disposable email domains are blocked.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const [uOk, bOk] = await Promise.all([
        checkUsernameAvailable(u),
        checkBgmiIdAvailable(bId),
      ]);
      if (!uOk) {
        setError('That username is already taken. Choose a unique handle.');
        setBusy(false);
        return;
      }
      if (!bOk) {
        setError('That BGMI Character ID is already linked to another player account.');
        setBusy(false);
        return;
      }
      await completePlayerRegistration({
        uid: firebaseUser.uid,
        email: firebaseUser.email ?? '',
        emailVerified: firebaseUser.emailVerified,
        authProvider: firebaseUser.providerData[0]?.providerId ?? 'password',
        username: u,
        bgmiName: bName,
        bgmiId: bId,
      });
      await refreshProfile();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(extractFriendlyError(err));
      refreshCaptcha();
    } finally {
      setBusy(false);
    }
  };

  const handleRecheckVerification = async () => {
    setBusy(true);
    setError('');
    try {
      const ok = await recheckEmailVerification();
      if (!ok) {
        setError('Email is not verified yet. Open the link in your inbox, then check again.');
      } else {
        setNotice('Email verified. Complete your player profile below.');
      }
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    const rl = checkRateLimit('resend_verify', 3, 60_000);
    if (!rl.allowed) {
      setError(`Please wait ${rl.waitSeconds}s before resending.`);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await sendVerificationEmailAgain();
      setNotice('Verification email sent again. Check spam/junk folders as well.');
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.18 }}
          className="relative w-full max-w-md max-h-[92vh] overflow-y-auto glass-panel rounded-2xl p-6 sm:p-8 shadow-2xl border border-white/10"
        >
          <button
            type="button"
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-lg text-[#9CA3B8] hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>

          {/* CASE 1: Email verification gate */}
          {firebaseUser && needsEmailVerification && (
            <div className="space-y-5">
              <div className="w-12 h-12 rounded-xl bg-[#2563EB]/15 border border-[#38BDF8]/30 flex items-center justify-center">
                <MailCheck className="w-6 h-6 text-[#38BDF8]" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                  Verify Your Email
                </h2>
                <p className="text-sm text-[#9CA3B8] leading-relaxed">
                  Unverified accounts cannot enter tournaments or count as verified players. We sent a verification link to{' '}
                  <span className="text-white font-medium">{firebaseUser.email}</span>.
                </p>
              </div>
              {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
              {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRecheckVerification}
                  className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  {busy ? 'Checking...' : "I've Verified My Email"}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="w-full py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-[#E5E7EB] transition-colors"
                >
                  Resend Verification Link
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full py-2 text-xs text-[#9CA3B8] hover:text-white transition-colors"
                >
                  Sign out and use another email
                </button>
              </div>
            </div>
          )}

          {/* CASE 2: Complete Player Onboarding */}
          {firebaseUser && needsOnboarding && (
            <form onSubmit={handleCompleteOnboarding} className="space-y-4">
              <div className="flex items-center gap-2.5 text-[#38BDF8]">
                <ShieldCheck className="w-5 h-5" />
                <span className="text-xs font-medium tracking-wide">Verified Email · Step 2 of 2</span>
              </div>
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                  Create Player Profile
                </h2>
                <p className="text-sm text-[#9CA3B8]">
                  Link your unique handle and BGMI Character ID. Each ID can only be registered once.
                </p>
              </div>

              {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                    Unique Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g. Shadow_Clutch"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                    BGMI In-Game Name (IGN)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={32}
                    value={bgmiName}
                    onChange={(e) => setBgmiName(e.target.value)}
                    placeholder="Exact in-game display name"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#C4C9D4] mb-1.5">
                    BGMI Character ID
                  </label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    minLength={6}
                    maxLength={16}
                    value={bgmiId}
                    onChange={(e) => setBgmiId(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 5123456789"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono tabular-nums text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-medium text-[#C4C9D4]">
                      Human Verification: What is <span className="font-mono text-white font-semibold">{captcha.prompt}</span>?
                    </label>
                    <button
                      type="button"
                      onClick={refreshCaptcha}
                      className="text-xs text-[#38BDF8] hover:text-sky-300 inline-flex items-center gap-1"
                    >
                      <RefreshCw className="w-3 h-3" /> New
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    value={captchaInput}
                    onChange={(e) => setCaptchaInput(e.target.value)}
                    placeholder="Enter answer"
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono tabular-nums text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                  />
                </div>
              </div>

              <div className="pt-2 space-y-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                >
                  {busy ? 'Creating Verified Profile...' : 'Complete Registration'}
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="w-full py-1.5 text-xs text-[#9CA3B8] hover:text-white transition-colors"
                >
                  Sign out
                </button>
              </div>
            </form>
          )}

          {/* CASE 3: Signed in and already has profile */}
          {firebaseUser && !needsEmailVerification && !needsOnboarding && (
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              </div>
              <h2 className="font-display text-2xl font-bold text-white">You are signed in</h2>
              <p className="text-sm text-[#9CA3B8]">Welcome back to {settings.siteName}.</p>
              <button
                type="button"
                onClick={() => {
                  onSuccess?.();
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-medium transition-colors"
              >
                Open Dashboard
              </button>
            </div>
          )}

          {/* CASE 4: Signed out — Login / Register / Forgot */}
          {!firebaseUser && (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className="font-display text-3xl font-bold tracking-wide text-white">
                  {tab === 'login' ? 'Player Sign In' : tab === 'register' ? 'Create Account' : 'Reset Password'}
                </h2>
                <p className="text-sm text-[#9CA3B8]">
                  Free-entry tournaments require a verified player account.
                </p>
              </div>

              {/* Segmented mode tabs */}
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0C0C14] border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTab('login')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    tab === 'login' ? 'bg-[#7C3AED] text-white' : 'text-[#9CA3B8] hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setTab('register')}
                  className={`py-2 text-xs font-medium rounded-md transition-colors ${
                    tab === 'register' ? 'bg-[#7C3AED] text-white' : 'text-[#9CA3B8] hover:text-white'
                  }`}
                >
                  Register
                </button>
              </div>

              {error && <BannerNotice tone="error" message={error} onDismiss={() => setError('')} />}
              {notice && <BannerNotice tone="success" message={notice} onDismiss={() => setNotice('')} />}

              {/* Primary instant Google Sign-In */}
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full py-2.5 px-4 rounded-lg bg-white text-[#07070B] hover:bg-zinc-100 disabled:opacity-50 text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Continue with Google
              </button>

              <div className="flex items-center gap-3 text-[11px] text-[#6B7280]">
                <span className="h-px flex-1 bg-white/10" />
                <span>or use email</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              {tab === 'login' && (
                <form onSubmit={handleLogin} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setTab('forgot')}
                      className="text-xs text-[#38BDF8] hover:text-sky-300"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                  >
                    {busy ? 'Signing in...' : 'Sign In with Email'}
                  </button>
                </form>
              )}

              {tab === 'register' && (
                <form onSubmit={handleRegister} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="w-full px-3 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Confirm</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat"
                        className="w-full px-3 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                      />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-medium text-[#C4C9D4]">
                        Verify: <span className="font-mono text-white">{captcha.prompt}</span> = ?
                      </label>
                      <button
                        type="button"
                        onClick={refreshCaptcha}
                        className="text-xs text-[#38BDF8] hover:text-sky-300"
                      >
                        Refresh
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      placeholder="Answer"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 font-mono text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <p className="text-[11px] text-[#9CA3B8] leading-relaxed">
                    Common disposable and temporary email domains are screened automatically, though no blocklist can guarantee 100% coverage. Email verification is mandatory.
                  </p>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                  >
                    {busy ? 'Creating Account...' : 'Register Account'}
                  </button>
                </form>
              )}

              {tab === 'forgot' && (
                <form onSubmit={handleForgot} className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C4C9D4] mb-1">Account Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0C0C14] border border-white/10 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#7C3AED]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-medium transition-colors"
                  >
                    {busy ? 'Sending...' : 'Send Reset Link'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('login')}
                    className="w-full py-1.5 text-xs text-[#9CA3B8] hover:text-white"
                  >
                    Back to Sign In
                  </button>
                </form>
              )}
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
