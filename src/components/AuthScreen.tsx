import React, { useState } from 'react';
import { ArrowLeft, Eye, Lock, ShieldCheck } from 'lucide-react';
import type { AuthUser, UserRole } from '../shared/types';
import { apiRequest, setAuthToken } from '../client/api';
import { btnPrimaryClass, Field, inputClass } from './ui';

export function AuthScreen({
  setupRequired,
  preferredRole,
  heroImageUrl,
  onSuccess,
  onBack,
}: {
  setupRequired: boolean;
  preferredRole?: UserRole;
  heroImageUrl?: string;
  onSuccess: (user: AuthUser) => void;
  onBack: () => void;
}) {
  const [email, setEmail] = useState(preferredRole === 'owner' ? 'owner@a3fitness.in' : 'admin@a3fitness.in');
  const [password, setPassword] = useState('');
  const [setupForm, setSetupForm] = useState({
    adminName: 'Agency Admin',
    adminEmail: 'admin@a3fitness.in',
    adminPassword: '',
    ownerName: 'Owner + Trainer',
    ownerEmail: 'owner@a3fitness.in',
    ownerPassword: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err: any) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/setup', {
        method: 'POST',
        body: JSON.stringify(setupForm),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err: any) {
      setError(err?.message || 'Unable to complete initial setup.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#05070B] grid grid-cols-1 lg:grid-cols-12">
      {/* Visual Side */}
      <div className="hidden lg:flex lg:col-span-6 relative flex-col justify-between p-12 border-r border-[#1A2434] overflow-hidden">
        {heroImageUrl && (
          <img
            src={heroImageUrl}
            alt="A3FITNESS Club"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
            referrerPolicy="no-referrer"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#05070B] via-[#05070B]/60 to-[#05070B]/80" />
        <div className="relative z-10">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-xs text-[#9BA9BC] hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Public Website</span>
          </button>
          <p className="mt-8 font-display text-4xl font-bold text-white">
            A3<span className="text-[#7DD3FC]">FITNESS</span>
          </p>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            Role-Separated Gym Operations Platform
          </h1>
          <div className="space-y-4 text-sm text-[#B8B8B8]">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-[#7DD3FC] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Agency Admin Panel</p>
                <p className="text-xs text-[#9BA9BC]">Full management of members, renewals, partial payments, receipts, expenses, trainers, live offer timers, and website content.</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Eye className="h-5 w-5 text-[#9BA9BC] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-white">Owner + Trainer Panel</p>
                <p className="text-xs text-[#9BA9BC]">Live visibility into gym metrics plus access to register new members — without edit or delete permissions on existing records.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Form Side */}
      <div className="lg:col-span-6 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md animate-fade-in">
          <div className="lg:hidden mb-8">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 text-xs text-[#9BA9BC] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Website</span>
            </button>
            <p className="mt-4 font-display text-3xl font-bold text-white">
              A3<span className="text-[#7DD3FC]">FITNESS</span>
            </p>
          </div>

          <div className="rounded-xl border border-[#1F2A3A] bg-[#0E131B] p-7">
            <div className="flex items-center gap-2.5 text-[#7DD3FC] mb-2">
              <Lock className="h-4 w-4" />
              <span className="text-xs font-medium">
                {setupRequired ? 'First-Run Security Setup' : 'Secure Portal Sign In'}
              </span>
            </div>

            {setupRequired ? (
              <>
                <h2 className="text-2xl font-semibold text-white">Create Admin Access</h2>
                <p className="mt-1.5 text-xs text-[#9BA9BC] leading-relaxed">
                  Set your Agency Admin password to unlock the control centre. Optionally configure a separate Owner + Trainer login now or later in Settings.
                </p>

                <form onSubmit={handleSetup} className="mt-6 space-y-4">
                  <Field label="Agency Admin Email" required>
                    <input
                      type="email"
                      required
                      className={inputClass}
                      value={setupForm.adminEmail}
                      onChange={(e) => setSetupForm({ ...setupForm, adminEmail: e.target.value })}
                    />
                  </Field>
                  <Field label="Agency Admin Password (min 6 chars)" required>
                    <input
                      type="password"
                      required
                      minLength={6}
                      className={inputClass}
                      placeholder="Choose a strong password"
                      value={setupForm.adminPassword}
                      onChange={(e) => setSetupForm({ ...setupForm, adminPassword: e.target.value })}
                    />
                  </Field>

                  <div className="pt-3 border-t border-[#1F2A3A] space-y-4">
                    <p className="text-xs font-medium text-[#D4D4D4]">Optional: Owner + Trainer Account</p>
                    <Field label="Owner + Trainer Email">
                      <input
                        type="email"
                        className={inputClass}
                        placeholder="owner@a3fitness.in"
                        value={setupForm.ownerEmail}
                        onChange={(e) => setSetupForm({ ...setupForm, ownerEmail: e.target.value })}
                      />
                    </Field>
                    <Field label="Owner + Trainer Password (min 6 chars)">
                      <input
                        type="password"
                        minLength={6}
                        className={inputClass}
                        placeholder="Leave blank to set later"
                        value={setupForm.ownerPassword}
                        onChange={(e) => setSetupForm({ ...setupForm, ownerPassword: e.target.value })}
                      />
                    </Field>
                  </div>

                  {error && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                      {error}
                    </p>
                  )}

                  <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full`}>
                    {loading ? 'Securing Portal...' : 'Save Credentials & Enter Panel'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-semibold text-white">
                  {preferredRole === 'owner' ? 'Owner + Trainer Sign In' : 'Sign In to A3FITNESS'}
                </h2>
                <p className="mt-1.5 text-xs text-[#9BA9BC]">
                  Enter your Agency Admin or Owner + Trainer credentials.
                </p>

                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <Field label="Email Address" required>
                    <input
                      type="email"
                      required
                      className={inputClass}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>
                  <Field label="Password" required>
                    <input
                      type="password"
                      required
                      className={inputClass}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </Field>

                  {error && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                      {error}
                    </p>
                  )}

                  <button type="submit" disabled={loading} className={`${btnPrimaryClass} w-full`}>
                    {loading ? 'Signing In...' : 'Sign In'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
