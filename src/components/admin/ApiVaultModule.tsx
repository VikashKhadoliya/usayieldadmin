'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  Save,
  RefreshCw,
  ShieldCheck,
  Database,
  Landmark,
  Link2,
  BarChart3,
  Loader2,
  Play,
} from 'lucide-react';
import type {
  AdminBankRate,
  ApiVaultField,
  FdicVerificationResult,
} from '@/lib/cms-types';
import type { MacroRates } from '@/lib/rates-shared';
import {
  saveApiVaultSlotAction,
  testCustomFeedAction,
  testFredSyncAction,
  testSupabaseConnectionAction,
  unmaskSettingAction,
  verifyFdicCertsAction,
} from '@/app/admin/actions';

interface ApiVaultModuleProps {
  vaultFields: Record<string, ApiVaultField>;
  supabaseStatus: {
    connected: boolean;
    tablesReady?: boolean;
    message: string;
  };
  macro: MacroRates;
  onBanksUpdated: (banks: AdminBankRate[]) => void;
  onMacroUpdated: (macro: MacroRates) => void;
  onToast: (type: 'success' | 'error' | 'info', title: string, detail?: string) => void;
  onRefreshSnapshot: () => Promise<void>;
}

export default function ApiVaultModule({
  vaultFields,
  supabaseStatus,
  macro,
  onBanksUpdated,
  onMacroUpdated,
  onToast,
  onRefreshSnapshot,
}: ApiVaultModuleProps) {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const [k, field] of Object.entries(vaultFields)) {
      init[k] = field.isSecret ? (field.hasValue ? field.maskedValue : '') : field.maskedValue;
    }
    return init;
  });

  const [revealed, setRevealed] = useState<Record<string, boolean>>({});
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [supaBadge, setSupaBadge] = useState(supabaseStatus);
  const [fdicResults, setFdicResults] = useState<FdicVerificationResult[] | null>(null);
  const [feedMessage, setFeedMessage] = useState<string | null>(null);

  const handleToggleReveal = async (key: string) => {
    if (revealed[key]) {
      setRevealed((prev) => ({ ...prev, [key]: false }));
      const field = vaultFields[key];
      if (field?.hasValue && values[key] && !values[key].startsWith('••••••')) {
        // Re-mask display if unchanged
      }
      return;
    }

    setBusyKey(`reveal-${key}`);
    try {
      const res = await unmaskSettingAction(key);
      if (res.value) {
        setValues((prev) => ({ ...prev, [key]: res.value }));
      }
      setRevealed((prev) => ({ ...prev, [key]: true }));
    } catch (err: any) {
      onToast('error', 'Failed to unmask credential', err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveSlot = async (
    slotId: string,
    keys: string[],
    category: 'api' | 'analytics'
  ) => {
    setBusyKey(`save-${slotId}`);
    try {
      const entries = keys.map((key) => ({
        key,
        value: values[key] || '',
        category,
        isSecret: vaultFields[key]?.isSecret ?? false,
      }));
      const res = await saveApiVaultSlotAction(entries);
      if (res.supabaseStatus) setSupaBadge(res.supabaseStatus);
      await onRefreshSnapshot();
      onToast(
        'success',
        `${slotId} Saved`,
        res.savedToSupabase
          ? 'Credentials persisted to Supabase system_settings.'
          : 'Saved to local configuration vault.'
      );
    } catch (err: any) {
      onToast('error', `Failed to save ${slotId}`, err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleTestSupabase = async () => {
    setBusyKey('test-supabase');
    try {
      const urlVal = values.NEXT_PUBLIC_SUPABASE_URL;
      const keyVal = values.SUPABASE_SERVICE_ROLE_KEY?.startsWith('••••••')
        ? undefined
        : values.SUPABASE_SERVICE_ROLE_KEY;
      const res = await testSupabaseConnectionAction(urlVal, keyVal);
      setSupaBadge(res);
      onToast(res.connected ? 'success' : 'error', 'Supabase Connection Test', res.message);
    } catch (err: any) {
      onToast('error', 'Supabase Connection Error', err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleTestFred = async () => {
    setBusyKey('test-fred');
    try {
      const res = await testFredSyncAction(values.FRED_API_KEY);
      if (res.macro) {
        onMacroUpdated(res.macro);
        onToast(
          'success',
          'FRED Macro Benchmarks Synced',
          `FEDFUNDS: ${res.macro.fedFundsRate.toFixed(2)}% • Savings Avg: ${res.macro.nationalSavingsAvg.toFixed(2)}% • 12m CD: ${res.macro.nationalCd12Avg.toFixed(2)}% (${res.macro.source})`
        );
      }
    } catch (err: any) {
      onToast('error', 'FRED Sync Failed', err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyFdic = async () => {
    setBusyKey('verify-fdic');
    try {
      const res = await verifyFdicCertsAction();
      setFdicResults(res.results);
      if (res.banks) onBanksUpdated(res.banks);
      onToast(
        res.failedCount === 0 ? 'success' : 'info',
        'FDIC BankFind Verification Complete',
        `${res.verifiedCount} verified active, ${res.failedCount} flagged.`
      );
    } catch (err: any) {
      onToast('error', 'FDIC Verification Failed', err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const handleTestFeed = async () => {
    setBusyKey('test-feed');
    try {
      const res = await testCustomFeedAction(
        values.CUSTOM_RATES_API_URL,
        values.AFFILIATE_API_KEY
      );
      setFeedMessage(res.message);
      if (res.banks) onBanksUpdated(res.banks);
      onToast(res.configured ? 'success' : 'info', 'Custom Rate Feed Check', res.message);
    } catch (err: any) {
      onToast('error', 'Custom Feed Error', err?.message);
    } finally {
      setBusyKey(null);
    }
  };

  const renderSecretInput = (key: string, placeholder: string) => {
    const isSecret = vaultFields[key]?.isSecret;
    const isShown = revealed[key];
    return (
      <div className="relative">
        <input
          type={isSecret && !isShown ? 'password' : 'text'}
          value={values[key] ?? ''}
          onChange={(e) => setValues((prev) => ({ ...prev, [key]: e.target.value }))}
          placeholder={placeholder}
          className="w-full px-3.5 py-2 pr-10 rounded-lg border border-slate-300 bg-white text-sm font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#10B981] focus:border-[#10B981]"
        />
        {isSecret && (
          <button
            type="button"
            onClick={() => handleToggleReveal(key)}
            disabled={busyKey === `reveal-${key}`}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0F172A]"
            title={isShown ? 'Mask value' : 'Unmask stored value'}
          >
            {busyKey === `reveal-${key}` ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isShown ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Live FRED Macro Snapshot Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>FEDFUNDS (Effective Rate)</span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold text-[11px]">
              {macro.isLive ? 'Live' : 'Baseline'}
            </span>
          </div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1">
            {macro.fedFundsRate.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">{macro.source}</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">SNDR (National Savings Avg)</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1">
            {macro.nationalSavingsAvg.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">FDIC National Deposit Benchmark</div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">CD12NRNJ (12-Mo CD Avg)</div>
          <div className="text-2xl font-bold text-[#0F172A] mt-1">
            {macro.nationalCd12Avg.toFixed(2)}%
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            Synced {new Date(macro.syncedAt).toLocaleString()}
          </div>
        </div>
      </div>

      {/* SLOT 1: Supabase Core Connection */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0F172A] text-emerald-400 flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Slot 1: Supabase Core Connection
              </h3>
              <p className="text-xs text-slate-500">
                Primary PostgreSQL database for bank rates, 50-state tax tables, articles, and system_settings.
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              supaBadge.connected
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-amber-50 text-amber-800 border border-amber-200'
            }`}
          >
            {supaBadge.connected ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                <span>Connected ✓</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                <span>Local Fallback Mode</span>
              </>
            )}
          </span>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2">
            {supaBadge.message}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                NEXT_PUBLIC_SUPABASE_URL
              </label>
              {renderSecretInput('NEXT_PUBLIC_SUPABASE_URL', 'https://your-project-id.supabase.co')}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                SUPABASE_SERVICE_ROLE_KEY
              </label>
              {renderSecretInput('SUPABASE_SERVICE_ROLE_KEY', 'eyJhbGciOiJIUzI1NiIs...')}
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                NEXT_PUBLIC_SUPABASE_ANON_KEY (Optional public read key)
              </label>
              {renderSecretInput('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'eyJhbGciOiJIUzI1NiIs...')}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleTestSupabase}
              disabled={busyKey === 'test-supabase'}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] transition-colors"
            >
              {busyKey === 'test-supabase' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 text-emerald-600" />
              )}
              <span>Test Connection</span>
            </button>
            <button
              type="button"
              onClick={() =>
                handleSaveSlot(
                  'Slot 1 (Supabase)',
                  [
                    'NEXT_PUBLIC_SUPABASE_URL',
                    'SUPABASE_SERVICE_ROLE_KEY',
                    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
                  ],
                  'api'
                )
              }
              disabled={busyKey === 'save-Slot 1 (Supabase)'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Credentials</span>
            </button>
          </div>
        </div>
      </div>

      {/* SLOT 2: US Federal Reserve (FRED) Macro API */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
              <Landmark className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Slot 2: US Federal Reserve (FRED) Macro API
              </h3>
              <p className="text-xs text-slate-500">
                Pulls live <code className="font-mono">FEDFUNDS</code>, <code className="font-mono">SNDR</code>, and <code className="font-mono">CD12NRNJ</code> series from api.stlouisfed.org.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestFred}
            disabled={busyKey === 'test-fred'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyKey === 'test-fred' ? 'animate-spin' : ''}`} />
            <span>Test &amp; Sync FRED Now</span>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-1.5 max-w-xl">
            <label className="block text-xs font-semibold text-slate-700">FRED_API_KEY</label>
            {renderSecretInput('FRED_API_KEY', 'Paste 32-character St. Louis Fed FRED API key...')}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => handleSaveSlot('Slot 2 (FRED)', ['FRED_API_KEY'], 'api')}
              disabled={busyKey === 'save-Slot 2 (FRED)'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save FRED Key</span>
            </button>
          </div>
        </div>
      </div>

      {/* SLOT 3: Official US FDIC BankFind API */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0F172A] border border-slate-200 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Slot 3: Official US FDIC BankFind API
              </h3>
              <p className="text-xs text-slate-500">
                Pre-configured US government endpoint verifying every bank&apos;s active FDIC Certificate #.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleVerifyFdic}
            disabled={busyKey === 'verify-fdic'}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            {busyKey === 'verify-fdic' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            <span>Verify All Bank FDIC Certs</span>
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1 w-full space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                FDIC BankFind Institutions Endpoint
              </label>
              {renderSecretInput(
                'FDIC_API_ENDPOINT',
                'https://banks.data.fdic.gov/api/institutions'
              )}
            </div>
            <button
              type="button"
              onClick={() => handleSaveSlot('Slot 3 (FDIC)', ['FDIC_API_ENDPOINT'], 'api')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Endpoint</span>
            </button>
          </div>

          {fdicResults && (
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Bank</th>
                    <th className="px-4 py-2.5">FDIC Cert #</th>
                    <th className="px-4 py-2.5">Official Charter Name</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {fdicResults.map((r) => (
                    <tr key={r.bankId}>
                      <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{r.bankName}</td>
                      <td className="px-4 py-2.5 font-mono text-slate-600">#{r.fdicCert}</td>
                      <td className="px-4 py-2.5 text-slate-600">
                        {r.institutionName
                          ? `${r.institutionName}${r.city ? ` (${r.city}, ${r.state})` : ''}`
                          : r.error || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        {r.verified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-semibold">
                            <AlertTriangle className="w-3 h-3" /> Check Needed
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* SLOT 4: Live Bank Rate Feed / Affiliate API */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0F172A] border border-slate-200 flex items-center justify-center">
              <Link2 className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Slot 4: Live Bank Rate Feed / Affiliate API
              </h3>
              <p className="text-xs text-slate-500">
                Optional JSON or affiliate partner rate feed endpoint for automated APY synchronization.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestFeed}
            disabled={busyKey === 'test-feed'}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A]"
          >
            {busyKey === 'test-feed' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>Test Feed</span>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {feedMessage && (
            <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-slate-700">
              {feedMessage}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                CUSTOM_RATES_API_URL
              </label>
              {renderSecretInput('CUSTOM_RATES_API_URL', 'https://api.partner-feed.com/v1/rates.json')}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                AFFILIATE_API_KEY
              </label>
              {renderSecretInput('AFFILIATE_API_KEY', 'Bearer or API token...')}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                handleSaveSlot(
                  'Slot 4 (Rate Feed)',
                  ['CUSTOM_RATES_API_URL', 'AFFILIATE_API_KEY'],
                  'api'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Feed Settings</span>
            </button>
          </div>
        </div>
      </div>

      {/* SLOT 5: Google AdSense & Analytics IDs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-100 text-[#0F172A] border border-slate-200 flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A]">
                Slot 5: Google AdSense &amp; Analytics IDs
              </h3>
              <p className="text-xs text-slate-500">
                Automatically injects Google AdSense &amp; GA4 tracking scripts into the public site layout once saved.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                ADSENSE_PUBLISHER_ID
              </label>
              {renderSecretInput('ADSENSE_PUBLISHER_ID', 'ca-pub-XXXXXXXXXXXXXXXX')}
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                GA_MEASUREMENT_ID
              </label>
              {renderSecretInput('GA_MEASUREMENT_ID', 'G-XXXXXXXXXX')}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                handleSaveSlot(
                  'Slot 5 (AdSense & GA4)',
                  ['ADSENSE_PUBLISHER_ID', 'GA_MEASUREMENT_ID'],
                  'analytics'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Analytics &amp; AdSense</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
