import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, session } from '../api';

export default function Auth({ register = false }: { register?: boolean }) {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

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
        await api('/auth/register', 'POST', { email, password, firstName, lastName });
      }
      const result = await api<{ access_token: string }>('/auth/login', 'POST', {
        email,
        password,
      });
      session.set(result.access_token);
      navigate('/app/contacts');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please verify your credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-[#f8fafc]">
      {/* Soft Luminous Ambient Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-gradient-to-tr from-indigo-500/10 via-purple-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="panel border-slate-200/90 shadow-xl p-8 sm:p-10 backdrop-blur-2xl">
          {/* Header */}
          <div className="text-center mb-8">
            <Link to="/" className="inline-flex items-center gap-3 mb-5 group">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-md shadow-indigo-500/25 group-hover:scale-105 transition-transform">
                ✦
              </span>
              <span className="font-extrabold text-2xl tracking-tight text-slate-900">
                Visible <span className="text-indigo-600">Marketing</span>
              </span>
            </Link>

            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {register ? 'Create your workspace account' : 'Welcome back'}
            </h1>
            <p className="text-sm text-slate-500 mt-2 font-normal">
              {register
                ? 'Get started with high-impact email campaigns and AI generation.'
                : 'Sign in to access your audience, campaigns, and email studio.'}
            </p>
          </div>

          {error && (
            <div className="notice error mb-6 text-sm" role="alert">
              <p className="font-medium">{error}</p>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            {register && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="firstName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    First Name
                  </label>
                  <input
                    id="firstName"
                    name="firstName"
                    autoComplete="given-name"
                    required
                    placeholder="Sarah"
                    className="w-full text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="lastName" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Last Name
                  </label>
                  <input
                    id="lastName"
                    name="lastName"
                    autoComplete="family-name"
                    required
                    placeholder="Jenkins"
                    className="w-full text-sm"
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
                className="w-full text-sm"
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
                  placeholder="••••••••••••"
                  className="w-full text-sm pr-16"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center px-3.5 text-xs text-slate-500 hover:text-slate-900 font-semibold"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={busy}
                className="action primary w-full text-center justify-center py-3 text-sm font-bold rounded-xl shadow-md shadow-indigo-500/25"
              >
                {busy ? 'Signing in…' : register ? 'Create account' : 'Sign in'}
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <p className="text-sm text-slate-500">
              {register ? 'Already have an account? ' : 'New to Visible Marketing? '}
              <Link
                to={register ? '/login' : '/register'}
                className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline ml-1"
              >
                {register ? 'Sign in' : 'Create an account'}
              </Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          Visible Marketing Platform · Enterprise Growth Suite
        </p>
      </div>
    </main>
  );
}
