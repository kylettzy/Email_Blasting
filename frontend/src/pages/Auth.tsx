import { useEffect, useRef, useState } from 'react';
import type { ClipboardEvent, FormEvent, KeyboardEvent, MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, session } from '../api';

export default function Auth({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [otpStep, setOtpStep] = useState<{ email: string; reason?: string } | null>(null);
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const [showPassword, setShowPassword] = useState(false);
  const [passwordValue, setPasswordValue] = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  function handleOtpChange(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setOtpDigits(next);
    otpRefs.current[Math.min(pasted.length, 5)]?.focus();
  }

  async function submitOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!otpStep) return;
    const code = otpDigits.join('');
    if (code.length < 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await api<{ access_token: string }>('/auth/verify-otp', 'POST', {
        email: otpStep.email,
        code,
      });
      session.set(result.access_token);
      setOtpStep(null);
      setSuccess(true);
      setTimeout(() => {
        navigate('/app/contacts');
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function handleResendOtp() {
    if (!otpStep || resendCooldown > 0) return;
    setError('');
    try {
      await api('/auth/resend-otp', 'POST', { email: otpStep.email });
      setResendCooldown(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to resend code.');
    }
  }
  const [sheen, setSheen] = useState({ x: 50, y: 50, active: false });
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [pointer, setPointer] = useState({ x: 50, y: 50 });

  function handlePageMouseMove(e: MouseEvent<HTMLElement>) {
    const x = (e.clientX / window.innerWidth) * 100;
    const y = (e.clientY / window.innerHeight) * 100;
    setPointer({ x, y });
  }

  function handleCardMouseMove(e: MouseEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const xPct = ((e.clientX - rect.left) / rect.width) * 100;
    const yPct = ((e.clientY - rect.top) / rect.height) * 100;

    const rx = ((yPct - 50) / 50) * -4;
    const ry = ((xPct - 50) / 50) * 4;

    setSheen({ x: xPct, y: yPct, active: true });
    setTilt({ rx, ry });
  }

  function handleCardMouseLeave() {
    setSheen((prev) => ({ ...prev, active: false }));
    setTilt({ rx: 0, ry: 0 });
  }

  const passwordStrength = Math.min(
    4,
    (passwordValue.length >= 8 ? 1 : 0) +
      (/[A-Z]/.test(passwordValue) ? 1 : 0) +
      (/[0-9]/.test(passwordValue) ? 1 : 0) +
      (/[^A-Za-z0-9]/.test(passwordValue) ? 1 : 0),
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '').trim();
    const firstName = String(form.get('firstName') || '').trim();
    const lastName = String(form.get('lastName') || '').trim();

    try {
      if (register) {
        const regResult = await api<{ requiresOtp?: boolean; email?: string }>('/auth/register', 'POST', {
          email,
          password,
          firstName,
          lastName,
        });
        if (regResult.requiresOtp) {
          setOtpStep({ email: regResult.email || email, reason: 'register' });
          setResendCooldown(30);
          return;
        }
      }
      const result = await api<{ access_token?: string; requiresOtp?: boolean; email?: string; reason?: string }>(
        '/auth/login',
        'POST',
        { email, password },
      );
      if (result.requiresOtp) {
        setOtpStep({ email: result.email || email, reason: result.reason });
        setResendCooldown(30);
        return;
      }
      if (result.access_token) {
        session.set(result.access_token);
        setSuccess(true);
        setTimeout(() => {
          navigate('/app/contacts');
        }, 900);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to sign in. Please verify your credentials.',
      );
    } finally {
      setBusy(false);
    }
  }

  const offsetX = (pointer.x - 50) * 0.8;
  const offsetY = (pointer.y - 50) * 0.8;

  return (
    <main
      onMouseMove={handlePageMouseMove}
      className="min-h-screen flex items-center justify-center p-4 sm:p-6 relative overflow-hidden bg-[#eef2ff] text-slate-900"
    >
      {/* Vivid Liquid-Color Backdrop (provides rich refraction through the glass) */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background: `
            radial-gradient(circle at ${pointer.x}% ${pointer.y}%, rgba(94, 234, 212, 0.55), transparent 40%),
            radial-gradient(circle at 15% 18%, rgba(167, 139, 250, 0.75), transparent 46%),
            radial-gradient(circle at 86% 24%, rgba(94, 234, 212, 0.65), transparent 45%),
            radial-gradient(circle at 78% 85%, rgba(129, 140, 248, 0.7), transparent 48%),
            radial-gradient(circle at 18% 85%, rgba(253, 164, 175, 0.65), transparent 46%)
          `,
        }}
      />

      {/* Reactive Floating Liquid Orbs behind the glass */}
      <div
        className="pointer-events-none absolute top-[14%] left-[22%] w-72 h-72 rounded-full bg-gradient-to-tr from-indigo-400/60 via-sky-300/60 to-cyan-200/50 blur-2xl transition-transform duration-700 ease-out"
        style={{
          transform: `translate(${offsetX * 1.1}px, ${offsetY * 1.1}px) scale(${focusedField ? 1.12 : 1})`,
        }}
      />
      <div
        className="pointer-events-none absolute bottom-[12%] right-[20%] w-80 h-80 rounded-full bg-gradient-to-bl from-fuchsia-300/60 via-purple-400/50 to-indigo-300/50 blur-2xl transition-transform duration-700 ease-out"
        style={{
          transform: `translate(${-offsetX * 1.25}px, ${-offsetY * 1.25}px) scale(${busy ? 1.15 : 1})`,
        }}
      />
      <div
        className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl transition-all duration-700 ${
          error
            ? 'bg-rose-400/45 scale-110'
            : focusedField
              ? 'bg-sky-300/50 scale-105'
              : 'bg-violet-300/40 scale-100'
        }`}
      />

      {/* Liquid Glass Card */}
      <div className="w-full max-w-md relative z-10" style={{ perspective: '1200px' }}>
        <div
          ref={cardRef}
          onMouseMove={handleCardMouseMove}
          onMouseLeave={handleCardMouseLeave}
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: sheen.active
              ? 'transform 0.14s ease-out'
              : 'transform 0.55s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`relative rounded-[32px] border-[1.5px] bg-gradient-to-br from-white/45 via-white/25 to-white/35 backdrop-blur-3xl backdrop-saturate-[180%] p-8 sm:p-10 shadow-[0_28px_70px_-15px_rgba(79,70,229,0.22),inset_0_2px_4px_rgba(255,255,255,0.92),inset_0_-4px_12px_rgba(99,102,241,0.14)] overflow-hidden ${
            error ? 'border-rose-300/90' : 'border-white/80'
          }`}
        >
          {/* Cursor-Following Liquid Caustic Sheen */}
          <div
            className="pointer-events-none absolute -inset-px rounded-[32px] transition-opacity duration-300"
            style={{
              opacity: sheen.active ? 1 : 0,
              background: `radial-gradient(360px circle at ${sheen.x}% ${sheen.y}%, rgba(255, 255, 255, 0.78), rgba(255, 255, 255, 0.18) 42%, transparent 70%)`,
            }}
          />

          {/* Top Glossy Specular Rim */}
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white to-transparent opacity-90" />

          {/* Header */}
          <div className="relative text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-3 mb-5 group">
              <span className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600 via-violet-600 to-purple-500 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-indigo-500/30 ring-1 ring-white/60 group-hover:scale-105 group-hover:rotate-3 transition-all duration-300">
                ✦
              </span>
              <span className="font-extrabold text-2xl tracking-tight text-slate-900">
                Visible <span className="text-indigo-600">Marketing</span>
              </span>
            </Link>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {register ? 'Create your workspace account' : 'Welcome back'}
            </h1>
            <p className="text-sm text-slate-600 mt-2 font-normal">
              {register
                ? 'Get started with high-impact email campaigns and AI generation.'
                : 'Sign in to access your audience, campaigns, and email studio.'}
            </p>
          </div>

          {error && (
            <div
              className="relative mb-6 rounded-2xl border border-rose-200/90 bg-rose-50/75 backdrop-blur-md px-4 py-3 text-sm text-rose-700 shadow-sm"
              role="alert"
            >
              <p className="font-medium">{error}</p>
            </div>
          )}

          {success ? (
            <div className="relative py-8 text-center animate-[fadeIn_0.35s_ease-out]">
              <div className="relative mx-auto mb-6 w-20 h-20 flex items-center justify-center">
                <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
                <span className="relative w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-400 via-teal-400 to-cyan-400 flex items-center justify-center text-white text-2xl font-bold shadow-[0_12px_30px_-6px_rgba(16,185,129,0.55),inset_0_2px_4px_rgba(255,255,255,0.75)] ring-2 ring-white/80">
                  ✓
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {register ? 'Account created!' : 'Signed in successfully'}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                Entering your workspace…
              </p>
              <div className="mt-6 mx-auto max-w-[200px] h-1.5 rounded-full bg-white/50 overflow-hidden border border-white/70">
                <div className="h-full w-full rounded-full bg-gradient-to-r from-indigo-500 via-teal-400 to-emerald-400 animate-[pulse_1s_ease-in-out_infinite]" />
              </div>
            </div>
          ) : otpStep ? (
            <form onSubmit={submitOtp} className="relative space-y-6">
              <div className="text-center">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/55 border border-white/85 text-xs font-semibold text-indigo-700 shadow-sm mb-3">
                  ✦ Email Verification
                </span>
                <p className="text-sm text-slate-600">
                  We sent a 6-digit code to{' '}
                  <span className="font-semibold text-slate-900">{otpStep.email}</span>
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    onPaste={handleOtpPaste}
                    onFocus={() => setFocusedField(`otp-${idx}`)}
                    onBlur={() => setFocusedField(null)}
                    aria-label={`Verification digit ${idx + 1}`}
                    className={`w-11 h-13 sm:w-12 sm:h-14 text-center text-lg font-bold rounded-2xl bg-white/45 backdrop-blur-xl border transition-all duration-200 shadow-[inset_0_2px_4px_rgba(255,255,255,0.85),inset_0_-2px_6px_rgba(99,102,241,0.1)] focus:bg-white/80 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/20 ${
                      digit ? 'border-indigo-300/90 scale-105 text-indigo-700' : 'border-white/85 text-slate-900'
                    }`}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="relative w-full text-center justify-center py-3.5 px-6 text-sm font-bold text-white rounded-full bg-gradient-to-r from-indigo-500/90 via-violet-500/90 to-purple-500/90 hover:from-indigo-500 hover:via-violet-500 hover:to-purple-500 border border-white/60 shadow-[0_14px_32px_-8px_rgba(99,102,241,0.55),inset_0_2px_4px_rgba(255,255,255,0.65),inset_0_-4px_10px_rgba(255,255,255,0.45)] hover:shadow-[0_18px_38px_-8px_rgba(99,102,241,0.65)] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200"
              >
                {busy ? 'Verifying…' : 'Verify & Continue'}
              </button>

              <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setOtpStep(null);
                    setOtpDigits(['', '', '', '', '', '']);
                    setError('');
                  }}
                  className="hover:text-slate-900 font-semibold transition-colors"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0}
                  className="text-indigo-600 hover:text-indigo-800 font-bold disabled:text-slate-400 transition-colors"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={submit} className="relative space-y-4">
            {register && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="firstName"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    First Name
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    autoComplete="given-name"
                    required
                    placeholder="Sarah"
                    onFocus={() => setFocusedField('firstName')}
                    onBlur={() => setFocusedField(null)}
                    className="w-full rounded-2xl bg-white/55 backdrop-blur-md border border-white/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] focus:bg-white/85 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 transition-all"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lastName"
                    className="block text-xs font-bold text-slate-700 mb-1.5"
                  >
                    Last Name
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    autoComplete="family-name"
                    required
                    placeholder="Jenkins"
                    onFocus={() => setFocusedField('lastName')}
                    onBlur={() => setFocusedField(null)}
                    className="w-full rounded-2xl bg-white/55 backdrop-blur-md border border-white/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] focus:bg-white/85 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 transition-all"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-bold text-slate-700 mb-1.5">
                Work Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@company.com"
                onFocus={() => setFocusedField('email')}
                onBlur={() => setFocusedField(null)}
                className="w-full rounded-2xl bg-white/55 backdrop-blur-md border border-white/90 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] focus:bg-white/85 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 transition-all"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-bold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  minLength={register ? 8 : 1}
                  required
                  value={passwordValue}
                  onChange={(e) => setPasswordValue(e.target.value)}
                  placeholder="••••••••••••"
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  className="w-full rounded-2xl bg-white/55 backdrop-blur-md border border-white/90 pl-3.5 pr-16 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 shadow-[inset_0_1px_1px_rgba(255,255,255,0.8)] focus:bg-white/85 focus:outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/15 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-slate-500 hover:text-indigo-600 font-semibold transition-colors"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>

              {register && passwordValue.length > 0 && (
                <div className="mt-2 flex items-center gap-1.5">
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={`h-1 flex-1 rounded-full transition-all duration-300 ${
                        passwordStrength >= level
                          ? passwordStrength >= 3
                            ? 'bg-indigo-500'
                            : 'bg-sky-400'
                          : 'bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={busy}
                className="relative w-full text-center justify-center py-3.5 px-6 text-sm font-bold text-white rounded-full bg-gradient-to-r from-indigo-500/90 via-violet-500/90 to-purple-500/90 hover:from-indigo-500 hover:via-violet-500 hover:to-purple-500 border border-white/60 shadow-[0_14px_32px_-8px_rgba(99,102,241,0.55),inset_0_2px_4px_rgba(255,255,255,0.65),inset_0_-4px_10px_rgba(255,255,255,0.45)] hover:shadow-[0_18px_38px_-8px_rgba(99,102,241,0.65)] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed transition-all duration-200"
              >
                {busy ? 'Signing in…' : register ? 'Create account' : 'Sign in'}
              </button>
            </div>
          </form>
          )}

          <div className="relative mt-8 pt-6 border-t border-white/60 text-center">
            <p className="text-sm text-slate-600">
              {register ? 'Already have an account? ' : 'New to Visible Marketing? '}
              <Link
                to={register ? '/login' : '/register'}
                className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline ml-1 transition-colors"
              >
                {register ? 'Sign in' : 'Create an account'}
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          Visible Marketing Platform · Enterprise Growth Suite
        </p>
      </div>
    </main>
  );
}
