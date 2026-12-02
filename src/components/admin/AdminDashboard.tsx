'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  KeyRound,
  Landmark,
  Map,
  FileText,
  ShieldCheck,
  RefreshCw,
  Database,
  LogOut,
  ExternalLink,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
  Loader2,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import ApiVaultModule from '@/components/admin/ApiVaultModule';
import BankRatesModule from '@/components/admin/BankRatesModule';
import StateRatesModule from '@/components/admin/StateRatesModule';
import ArticlesCmsModule from '@/components/admin/ArticlesCmsModule';
import SiteComplianceModule from '@/components/admin/SiteComplianceModule';
import {
  getAdminDashboardSnapshot,
  seedInitialDataAction,
} from '@/app/admin/actions';
import type {
  AdminBankRate,
  AdminStateRate,
  ApiVaultField,
  CmsArticle,
  ComplianceSettings,
} from '@/lib/cms-types';
import type { MacroRates } from '@/lib/rates-shared';

type AdminTab =
  | 'api-vault'
  | 'bank-rates'
  | 'state-rates'
  | 'articles'
  | 'site-compliance';

interface AdminDashboardSnapshot {
  vaultFields: Record<string, ApiVaultField>;
  supabaseStatus: {
    connected: boolean;
    tablesReady?: boolean;
    message: string;
  };
  macro: MacroRates;
  lastSyncAt: string;
  banks: AdminBankRate[];
  states: AdminStateRate[];
  articles: CmsArticle[];
  compliance: ComplianceSettings;
}

interface ToastItem {
  id: number;
  type: 'success' | 'error' | 'info';
  title: string;
  detail?: string;
}

const NAV_TABS: Array<{
  id: AdminTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'api-vault',
    label: 'API Keys & Live Sync',
    subtitle: 'Manage Supabase, FRED, FDIC BankFind, Rate Feeds, AdSense & GA4 credentials.',
    icon: KeyRound,
  },
  {
    id: 'bank-rates',
    label: 'Bank Rates (HYSA & CDs)',
    subtitle: 'Full CRUD & 2-second inline APY quick-edit for US FDIC-insured offers.',
    icon: Landmark,
  },
  {
    id: 'state-rates',
    label: 'State Rates (50 States)',
    subtitle: 'Edit state income tax rates, local averages, top APYs, and regional badges.',
    icon: Map,
  },
  {
    id: 'articles',
    label: 'Posts & Guides',
    subtitle: 'WordPress-style editorial publishing system powering /learn & /learn/[slug].',
    icon: FileText,
  },
  {
    id: 'site-compliance',
    label: 'Site & Compliance',
    subtitle: 'Manage FTC Advertiser Disclosures, Verification Board audit dates, and Footer copy.',
    icon: ShieldCheck,
  },
];

export default function AdminDashboard({
  initialSnapshot,
}: {
  initialSnapshot: AdminDashboardSnapshot;
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>('api-vault');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [vaultFields, setVaultFields] = useState(initialSnapshot.vaultFields);
  const [supabaseStatus, setSupabaseStatus] = useState(initialSnapshot.supabaseStatus);
  const [macro, setMacro] = useState(initialSnapshot.macro);
  const [lastSyncAt, setLastSyncAt] = useState(initialSnapshot.lastSyncAt);
  const [banks, setBanks] = useState(initialSnapshot.banks);
  const [states, setStates] = useState(initialSnapshot.states);
  const [articles, setArticles] = useState(initialSnapshot.articles);
  const [compliance, setCompliance] = useState(initialSnapshot.compliance);

  const [syncingAll, setSyncingAll] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (type: ToastItem['type'], title: string, detail?: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, title, detail }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  };

  const refreshSnapshot = async () => {
    const fresh = await getAdminDashboardSnapshot();
    setVaultFields(fresh.vaultFields);
    setSupabaseStatus(fresh.supabaseStatus);
    setMacro(fresh.macro);
    setLastSyncAt(fresh.lastSyncAt);
    setBanks(fresh.banks);
    setStates(fresh.states);
    setArticles(fresh.articles);
    setCompliance(fresh.compliance);
  };

  const handleSyncAllRealTimeData = async () => {
    setSyncingAll(true);
    try {
      const res = await fetch('/api/cron/sync-rates', {
        method: 'POST',
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        pushToast('error', 'Real-Time Sync Failed', data.error || `HTTP ${res.status}`);
        return;
      }

      await refreshSnapshot();
      pushToast(
        'success',
        'All Real-Time Data Synced',
        `FEDFUNDS ${data.macroBenchmarks?.fedFundsRate?.toFixed(2)}% • ${data.databaseStatus?.bankRatesUpdated || 0} banks & ${data.databaseStatus?.stateRatesUpdated || 0} states refreshed.`
      );
    } catch (err: any) {
      pushToast('error', 'Real-Time Sync Error', err?.message);
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSeedInitialData = async () => {
    setSeeding(true);
    try {
      const res = await seedInitialDataAction();
      if (res.banks) setBanks(res.banks);
      if (res.states) setStates(res.states);
      if (res.articles) setArticles(res.articles);
      if (res.compliance) setCompliance(res.compliance);
      pushToast('success', 'Initial Verified US Data Seeded', res.message);
    } catch (err: any) {
      pushToast('error', 'Seed Failed', err?.message);
    } finally {
      setSeeding(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth', { method: 'DELETE' });
    router.refresh();
  };

  const currentTabMeta = NAV_TABS.find((t) => t.id === activeTab)!;
  const topApy = banks.length > 0 ? Math.max(...banks.map((b) => Number(b.apy))) : 0;
  const publishedCount = articles.filter((a) => a.status === 'published').length;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F172A]/60 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Deep Navy (#0F172A) Enterprise Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0F172A] text-slate-200 flex flex-col border-r border-slate-800 transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-800 flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-2">
            <BrandLogo variant="light" size="sm" />
          </Link>
          <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-bold uppercase tracking-wider">
            CMS v2
          </span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
          <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            CMS &amp; API Modules
          </div>
          {NAV_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-[#10B981] text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Sidebar Status & Actions */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <div className="p-3 rounded-xl bg-slate-800/70 border border-slate-700/60 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Database</span>
              <span
                className={`font-semibold ${
                  supabaseStatus.connected ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {supabaseStatus.connected ? 'Supabase Live ✓' : 'Local Fallback'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Last Sync</span>
              <span className="text-slate-300 font-mono text-[10px]">
                {new Date(lastSyncAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              target="_blank"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition-colors"
            >
              <span>Live Site</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-rose-900/60 text-xs font-semibold text-slate-300 hover:text-rose-200 transition-colors"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Enterprise Header Bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] tracking-tight">
                  {currentTabMeta.label}
                </h1>
                <p className="text-xs text-slate-500">{currentTabMeta.subtitle}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleSeedInitialData}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F172A] transition-colors"
              >
                {seeding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                ) : (
                  <Database className="w-3.5 h-3.5 text-emerald-600" />
                )}
                <span>Seed Initial Verified US Data</span>
              </button>

              <button
                type="button"
                onClick={handleSyncAllRealTimeData}
                disabled={syncingAll}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#10B981] hover:bg-[#059669] disabled:opacity-70 text-white text-xs font-semibold shadow-xs transition-all"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? 'animate-spin' : ''}`} />
                <span>
                  {syncingAll ? 'Syncing Live Feeds...' : '🔄 Sync All Real-Time Data Now'}
                </span>
              </button>
            </div>
          </div>
        </header>

        {/* Summary KPI Strip */}
        <div className="px-4 sm:px-6 lg:px-8 pt-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Top Live APY
              </div>
              <div className="text-2xl font-bold text-[#10B981] mt-1">{topApy.toFixed(2)}%</div>
              <div className="text-[11px] text-slate-500">{banks.length} active bank offers</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Fed Funds Benchmark
              </div>
              <div className="text-2xl font-bold text-[#0F172A] mt-1">
                {macro.fedFundsRate.toFixed(2)}%
              </div>
              <div className="text-[11px] text-slate-500">{macro.source}</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                US State Coverage
              </div>
              <div className="text-2xl font-bold text-[#0F172A] mt-1">{states.length} States</div>
              <div className="text-[11px] text-slate-500">Tax &amp; regional rates live</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Editorial Guides
              </div>
              <div className="text-2xl font-bold text-[#0F172A] mt-1">
                {publishedCount} Published
              </div>
              <div className="text-[11px] text-slate-500">
                {articles.length - publishedCount} drafts in CMS
              </div>
            </div>
          </div>
        </div>

        {/* Active Module Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {activeTab === 'api-vault' && (
            <ApiVaultModule
              vaultFields={vaultFields}
              supabaseStatus={supabaseStatus}
              macro={macro}
              onBanksUpdated={setBanks}
              onMacroUpdated={setMacro}
              onToast={pushToast}
              onRefreshSnapshot={refreshSnapshot}
            />
          )}

          {activeTab === 'bank-rates' && (
            <BankRatesModule
              banks={banks}
              onBanksUpdated={setBanks}
              onToast={pushToast}
            />
          )}

          {activeTab === 'state-rates' && (
            <StateRatesModule
              states={states}
              onStatesUpdated={setStates}
              onToast={pushToast}
            />
          )}

          {activeTab === 'articles' && (
            <ArticlesCmsModule
              articles={articles}
              onArticlesUpdated={setArticles}
              onToast={pushToast}
            />
          )}

          {activeTab === 'site-compliance' && (
            <SiteComplianceModule
              compliance={compliance}
              onComplianceUpdated={setCompliance}
              onToast={pushToast}
            />
          )}
        </main>
      </div>

      {/* Live Sync & Action Toast Stack */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto bg-white rounded-xl border border-slate-200 shadow-lg p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0 mt-0.5" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            )}
            {toast.type === 'info' && (
              <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-[#0F172A]">{toast.title}</div>
              {toast.detail && (
                <div className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                  {toast.detail}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
