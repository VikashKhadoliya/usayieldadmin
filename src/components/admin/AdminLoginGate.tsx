'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Lock, Eye, EyeOff, ShieldCheck, ArrowRight, AlertCircle } from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';

interface AdminLoginGateProps {
  devDefaultMode: boolean;
  authConfigured: boolean;
}

export default function AdminLoginGate({
  devDefaultMode,
  authConfigured,
}: AdminLoginGateProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || 'Authentication failed.');
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError('Network error while authenticating.');
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <BrandLogo variant="light" size="lg" />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Enterprise CMS &amp; Real-Time API Control Plane</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-1">
            <h1 className="text-xl font-bold text-[#0F172A]">Sign in to USAYield Admin</h1>
            <p className="text-xs text-slate-500">
              Enter your administrator password (`ADMIN_PASSWORD`) to manage API integrations, bank APYs, 50-state rates, and editorial guides.
            </p>
          </div>

          {!authConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Configuration Required:</strong> Set <code>ADMIN_PASSWORD</code> in your environment variables before signing in.
              </span>
            </div>
          )}

          {devDefaultMode && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center justify-between gap-2">
              <span>
                Dev mode active (<code>ADMIN_PASSWORD</code> unset). Default password:{' '}
                <code className="font-mono font-bold text-[#0F172A]">usayield-admin</code>
              </span>
              <button
                type="button"
                onClick={() => setPassword('usayield-admin')}
                className="text-emerald-700 font-semibold hover:underline shrink-0"
              >
                Auto-fill
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-password" className="block text-xs font-semibold text-slate-700">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter ADMIN_PASSWORD..."
                  required
                  autoFocus
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:border-[#10B981]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !authConfigured}
              className="w-full py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-[#059669] disabled:opacity-50 text-white text-sm font-semibold shadow-sm transition-all flex items-center justify-center gap-2"
            >
              <span>{loading ? 'Verifying Session...' : 'Access Admin Panel'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>HTTP-only HMAC Session</span>
            <Link href="/" className="text-slate-600 hover:text-[#0F172A] font-medium">
              &larr; Back to USAYield.com
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
