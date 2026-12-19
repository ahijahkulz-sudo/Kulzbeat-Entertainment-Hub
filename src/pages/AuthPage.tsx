import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Disc3,
  KeyRound,
  LogIn,
  MailCheck,
  Mic2,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { EMAIL_PATTERN, FIELD_LIMITS } from '../lib/validation';

type AuthTab = 'register' | 'login' | 'reset';
type AccountChoice = 'producer' | 'artist';

export const AuthPage: React.FC = () => {
  const {
    user,
    authReady,
    signingIn,
    isAdmin,
    isProducer,
    isEmailVerified,
    isSuspended,
    producerStatus,
    authError,
    clearAuthError,
    registerWithEmail,
    loginWithEmail,
    signInWithGoogle,
    resendVerificationEmail,
    refreshVerificationAndSync,
    sendPasswordReset,
    signOutUser,
  } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();

  const searchParams = new URLSearchParams(location.search);
  const initialMode = searchParams.get('mode') === 'login' ? 'login' : 'register';
  const initialRole = searchParams.get('role') === 'producer' ? 'producer' : 'artist';
  const redirectTarget = searchParams.get('next') || '';

  const [activeTab, setActiveTab] = useState<AuthTab>(initialMode);
  const [accountChoice, setAccountChoice] = useState<AccountChoice>(initialRole);

  // Form states
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [stageName, setStageName] = useState('');
  const [primaryGenres, setPrimaryGenres] = useState('Afrobeat, Amapiano');
  const [dawSetup, setDawSetup] = useState('');
  const [portfolioLink, setPortfolioLink] = useState('');
  const [producerBio, setProducerBio] = useState('');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    clearAuthError();
    setLocalError(null);
    setStatusMessage(null);
  }, [activeTab, accountChoice, clearAuthError]);

  useEffect(() => {
    if (!authReady || !user || !isEmailVerified) return;
    if (redirectTarget && redirectTarget.startsWith('/')) {
      navigate(redirectTarget, { replace: true });
      return;
    }
    if (isAdmin) {
      navigate('/admin', { replace: true });
    } else if (isProducer || producerStatus === 'pending') {
      navigate('/producer', { replace: true });
    } else {
      navigate('/artist', { replace: true });
    }
  }, [authReady, user, isEmailVerified, isAdmin, isProducer, producerStatus, redirectTarget, navigate]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage(null);

    if (displayName.trim().length < 2) {
      setLocalError('Please enter your full name or artist name.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setLocalError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }
    if (accountChoice === 'producer') {
      if (stageName.trim().length < 2) {
        setLocalError('Please provide your Producer Stage Name.');
        return;
      }
      if (producerBio.trim().length < 10) {
        setLocalError('Please provide a brief producer bio (at least 10 characters).');
        return;
      }
    }

    setSubmitting(true);
    try {
      const res = await registerWithEmail({
        email,
        password,
        displayName,
        accountType: accountChoice,
        producerDraft:
          accountChoice === 'producer'
            ? {
                stageName,
                primaryGenres,
                dawSetup,
                portfolioLink,
                bio: producerBio,
              }
            : undefined,
      });
      if (res.needsVerification) {
        setStatusMessage(
          'Verification email sent! Please check your inbox and verify your email, then click Refresh Status below.',
        );
      }
    } catch {
      // Error surfaced via authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage(null);

    if (!EMAIL_PATTERN.test(email.trim()) || !password) {
      setLocalError('Enter your registered email and password.');
      return;
    }
    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setStatusMessage(null);
    if (!EMAIL_PATTERN.test(email.trim())) {
      setLocalError('Enter the email address linked to your account.');
      return;
    }
    setSubmitting(true);
    try {
      await sendPasswordReset(email);
      setStatusMessage('Password reset instructions have been sent to your email address.');
    } catch {
      // Handled via authError
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleContinue = async () => {
    setLocalError(null);
    setStatusMessage(null);
    if (activeTab === 'register' && accountChoice === 'producer' && stageName.trim().length < 2) {
      setLocalError(
        'Enter your Producer Stage Name above before continuing with Google as a Producer.',
      );
      return;
    }
    await signInWithGoogle(
      accountChoice,
      accountChoice === 'producer'
        ? {
            stageName: stageName || displayName || 'Kulzbeat Producer',
            primaryGenres: primaryGenres || 'Afrobeat',
            dawSetup,
            portfolioLink,
            bio:
              producerBio.trim().length >= 10
                ? producerBio
                : 'Independent music producer joining Kulzbeat Track Market.',
          }
        : undefined,
    );
  };

  if (user && !isEmailVerified) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl fluent-card border-[#0078D4]/30 dark:border-[#50B0F0]/30 p-8">
          <div className="flex items-center gap-3 text-[#0078D4] dark:text-[#50B0F0]">
            <MailCheck className="h-7 w-7" />
            <h1 className="font-display text-2xl font-bold text-[#1A1A1A] dark:text-[#F5F5F5]">
              Verify Your Email Address
            </h1>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-[#475569] dark:text-slate-300">
            We sent a verification link to <strong className="text-[#1A1A1A] dark:text-[#F5F5F5]">{user.email}</strong>.
            Email verification is required before activating your marketplace permissions, purchases, or producer application.
          </p>

          {(localError || authError) && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{localError || authError}</span>
            </div>
          )}

          {statusMessage && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={async () => {
                setLocalError(null);
                setStatusMessage(null);
                const verified = await refreshVerificationAndSync();
                if (!verified) {
                  setLocalError('Email not marked as verified yet. Click the link in your inbox first.');
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl fluent-btn-primary px-5 py-2.5 text-sm font-semibold"
            >
              <RefreshCw className="h-4 w-4" />
              I&apos;ve Verified — Refresh Status
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await resendVerificationEmail();
                  setStatusMessage('A fresh verification link has been sent.');
                } catch {
                  // Handled
                }
              }}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl fluent-card px-4 py-2.5 text-sm font-medium text-[#1A1A1A] hover:border-[#0078D4]/40 dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40"
            >
              Resend Email
            </button>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="inline-flex min-h-[44px] items-center rounded-xl px-4 py-2.5 text-sm text-[#64748B] hover:text-[#1A1A1A] dark:text-slate-400 dark:hover:text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (user && isSuspended) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl fluent-card border-red-500/40 p-8">
          <h1 className="font-display text-xl font-bold text-red-600 dark:text-red-400">
            Account Suspended
          </h1>
          <p className="mt-3 text-sm text-[#475569] dark:text-slate-300">
            Your Kulzbeat marketplace account is currently suspended. Contact Kulzbeat administration at{' '}
            <a href="mailto:kulzbeatentertainmenthub@proton.me" className="text-[#0078D4] dark:text-[#50B0F0] underline">
              kulzbeatentertainmenthub@proton.me
            </a>{' '}
            for review.
          </p>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="mt-6 rounded-xl fluent-card px-4 py-2 text-sm font-medium text-[#1A1A1A] dark:text-[#F5F5F5]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl fluent-card overflow-hidden p-1">
          <img
            src="/kulzbeat-icon.png"
            alt="Kulzbeat"
            className="h-full w-full rounded-xl object-contain dark:hidden"
          />
          <img
            src="/kulzbeat-icon-dark.png"
            alt="Kulzbeat"
            className="hidden h-full w-full rounded-xl object-contain dark:block"
          />
        </div>
        <p className="text-xs font-mono font-semibold uppercase tracking-[0.2em] text-[#0078D4] dark:text-[#50B0F0]">
          Kulzbeat Track Market &amp; Studio Portal
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-[#1A1A1A] sm:text-4xl dark:text-[#F5F5F5]">
          {activeTab === 'register'
            ? 'Choose Your Marketplace Account Type'
            : activeTab === 'login'
              ? 'Sign In to Kulzbeat'
              : 'Reset Your Password'}
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm text-[#64748B] dark:text-slate-300">
          One platform connecting independent music producers and recording artists with transparent licensing and secure delivery.
        </p>
      </div>

      {/* Mode Switcher Tabs */}
      <div className="mx-auto mb-8 flex max-w-md rounded-2xl fluent-card p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('register')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
            activeTab === 'register'
              ? 'fluent-btn-primary'
              : 'text-[#64748B] hover:text-[#1A1A1A] dark:text-slate-400 dark:hover:text-[#F5F5F5]'
          }`}
        >
          Create Account
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('login')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
            activeTab === 'login'
              ? 'fluent-btn-primary'
              : 'text-[#64748B] hover:text-[#1A1A1A] dark:text-slate-400 dark:hover:text-[#F5F5F5]'
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reset')}
          className={`flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
            activeTab === 'reset'
              ? 'fluent-btn-primary'
              : 'text-[#64748B] hover:text-[#1A1A1A] dark:text-slate-400 dark:hover:text-[#F5F5F5]'
          }`}
        >
          Reset
        </button>
      </div>

      {/* Role Cards shown on Registration */}
      {activeTab === 'register' && (
        <div className="mb-8 grid gap-4 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setAccountChoice('producer')}
            className={`group rounded-2xl border p-6 text-left transition-all ${
              accountChoice === 'producer'
                ? 'border-[#0078D4] bg-[#0078D4]/8 ring-2 ring-[#0078D4]/30 dark:border-[#50B0F0] dark:bg-[#50B0F0]/12 dark:ring-[#50B0F0]/30'
                : 'fluent-card fluent-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                  accountChoice === 'producer'
                    ? 'fluent-btn-primary'
                    : 'bg-[#0078D4]/10 text-[#0078D4] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                }`}
              >
                <Disc3 className="h-5 w-5" />
              </div>
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  accountChoice === 'producer'
                    ? 'text-[#0078D4] dark:text-[#50B0F0]'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {accountChoice === 'producer' ? 'Selected' : 'Seller Role'}
              </span>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
              JOIN AS A PRODUCER
            </h2>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-300">
              I want to upload, showcase and sell my beats and instrumentals.
            </p>
            <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
              Includes your own public producer storefront, licence pricing, analytics, and sales tracking after Admin approval.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setAccountChoice('artist')}
            className={`group rounded-2xl border p-6 text-left transition-all ${
              accountChoice === 'artist'
                ? 'border-[#0078D4] bg-[#0078D4]/8 ring-2 ring-[#0078D4]/30 dark:border-[#50B0F0] dark:bg-[#50B0F0]/12 dark:ring-[#50B0F0]/30'
                : 'fluent-card fluent-card-hover'
            }`}
          >
            <div className="flex items-start justify-between gap-4">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl transition-colors ${
                  accountChoice === 'artist'
                    ? 'fluent-btn-primary'
                    : 'bg-[#0078D4]/10 text-[#0078D4] dark:bg-[#50B0F0]/15 dark:text-[#50B0F0]'
                }`}
              >
                <Mic2 className="h-5 w-5" />
              </div>
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  accountChoice === 'artist'
                    ? 'text-[#0078D4] dark:text-[#50B0F0]'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {accountChoice === 'artist' ? 'Selected' : 'Buyer Role'}
              </span>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-[#1A1A1A] dark:text-[#F5F5F5]">
              JOIN AS AN ARTIST
            </h2>
            <p className="mt-2 text-sm text-[#475569] dark:text-slate-300">
              I want to discover, purchase and download beats from producers.
            </p>
            <p className="mt-3 text-xs text-[#64748B] dark:text-slate-400">
              Includes instant download library, order receipts, signed licence certificates, favourites, and producer following.
            </p>
          </button>
        </div>
      )}

      {/* Main Auth Card */}
      <div className="mx-auto max-w-2xl rounded-2xl fluent-card p-6 sm:p-8">
        {(localError || authError) && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{localError || authError}</span>
          </div>
        )}

        {statusMessage && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {activeTab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-900/10 pb-3 dark:border-white/10">
              <span className="text-sm font-semibold text-[#1A1A1A] dark:text-[#F5F5F5]">
                {accountChoice === 'producer'
                  ? 'Producer Application & Registration'
                  : 'Artist Registration'}
              </span>
              <span className="text-xs text-[#64748B] dark:text-slate-400">
                Email verification required
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.emailMax}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                Password * (min. 6 characters)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a secure password"
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>

            {accountChoice === 'producer' && (
              <div className="space-y-4 rounded-xl border border-slate-900/10 bg-[#F3F6FA] p-4 dark:border-white/10 dark:bg-[#1C1C1C]">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#0078D4] dark:text-[#50B0F0]">
                  <ShieldCheck className="h-4 w-4" />
                  Producer Storefront Details (Reviewed by Kulzbeat Admin)
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Producer Stage / Brand Name *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.stageNameMax}
                      value={stageName}
                      onChange={(e) => setStageName(e.target.value)}
                      placeholder="e.g. Kofi Beatz"
                      className="w-full rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Primary Genres *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={primaryGenres}
                      onChange={(e) => setPrimaryGenres(e.target.value)}
                      placeholder="Afrobeat, Amapiano, Trap"
                      className="w-full rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Primary DAW / Setup
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={dawSetup}
                      onChange={(e) => setDawSetup(e.target.value)}
                      placeholder="FL Studio, Ableton Live, Logic Pro"
                      className="w-full rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                      Portfolio / Sound Link (optional)
                    </label>
                    <input
                      type="url"
                      maxLength={400}
                      value={portfolioLink}
                      onChange={(e) => setPortfolioLink(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#475569] dark:text-slate-300">
                    Producer Bio &amp; Production Focus *
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={FIELD_LIMITS.bioMax}
                    value={producerBio}
                    onChange={(e) => setProducerBio(e.target.value)}
                    placeholder="Tell artists about your signature sound, credits, and style..."
                    className="w-full rounded-xl border border-slate-900/10 bg-white px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#252525] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || signingIn}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              {submitting
                ? 'Creating Account...'
                : accountChoice === 'producer'
                  ? 'Register & Submit Producer Application'
                  : 'Create Artist Account'}
            </button>
          </form>
        )}

        {activeTab === 'login' && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting || signingIn}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        )}

        {activeTab === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <p className="text-sm text-[#475569] dark:text-slate-300">
              Enter the email linked to your Kulzbeat account and we&apos;ll send a secure password reset link.
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-900/10 bg-[#F3F6FA] px-3.5 py-2.5 text-sm text-[#1A1A1A] focus:border-[#0078D4] focus:outline-none dark:border-white/10 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:focus:border-[#50B0F0]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl fluent-btn-primary px-5 py-3 text-sm font-semibold disabled:opacity-60"
            >
              <KeyRound className="h-4 w-4" />
              {submitting ? 'Sending Reset Link...' : 'Send Password Reset Email'}
            </button>
          </form>
        )}

        {activeTab !== 'reset' && (
          <>
            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
              <span className="text-xs font-medium uppercase tracking-wider text-[#64748B] dark:text-slate-400">
                Or continue instantly
              </span>
              <div className="h-px flex-1 bg-slate-900/10 dark:bg-white/10" />
            </div>

            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleGoogleContinue()}
              className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-xl border border-slate-900/15 bg-[#F3F6FA] px-5 py-2.5 text-sm font-semibold text-[#1A1A1A] transition hover:border-[#0078D4]/40 disabled:opacity-60 dark:border-white/15 dark:bg-[#1C1C1C] dark:text-[#F5F5F5] dark:hover:border-[#50B0F0]/40"
            >
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#0078D4] text-xs font-bold text-white dark:bg-[#50B0F0] dark:text-[#1C1C1C]">
                G
              </span>
              {signingIn
                ? 'Waiting for Google Sign-In...'
                : activeTab === 'register'
                  ? `Continue with Google as ${accountChoice === 'producer' ? 'Producer' : 'Artist'}`
                  : 'Sign In with Google'}
            </button>
          </>
        )}

        <div className="mt-6 border-t border-slate-900/10 pt-4 text-center text-xs text-[#64748B] dark:border-white/10 dark:text-slate-400">
          By joining Kulzbeat Track Market, you agree to our{' '}
          <Link to="/legal" className="text-[#0078D4] dark:text-[#50B0F0] underline">
            Marketplace Licensing &amp; Privacy Terms
          </Link>
          .
        </div>
      </div>
    </div>
  );
};
