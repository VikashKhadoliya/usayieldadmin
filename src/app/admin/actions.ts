'use server';

import { revalidatePath } from 'next/cache';
import { requireAdminSession } from '@/lib/admin-auth';
import {
  createBankRate,
  deleteBankRate,
  deleteCmsArticle,
  getAllArticles,
  getAllBanks,
  getAllSettingsRaw,
  getAllStateRates,
  getComplianceSettings,
  getEffectiveSetting,
  maskSecret,
  resolveSupabaseCredentials,
  saveCmsArticle,
  saveSettingsBatch,
  seedInitialVerifiedData,
  testSupabaseConnection,
  updateBankRate,
  updateStateRateRecord,
} from '@/lib/cms-store';
import {
  getLiveMacroRates,
  syncCustomRateFeed,
  verifyAllBankFdicCerts,
} from '@/lib/rates-service';
import type {
  AdminBankRate,
  AdminStateRate,
  ApiVaultField,
  CmsArticle,
  ComplianceSettings,
  SettingCategory,
} from '@/lib/cms-types';

function revalidateSitePaths() {
  const paths = [
    '/',
    '/rates',
    '/states',
    '/savings-rates',
    '/cd-rates',
    '/calculator',
    '/learn',
    '/disclaimer',
    '/about',
    '/api/rates/live',
    '/sitemap.xml',
  ];
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // Ignore
    }
  }
}

const VAULT_FIELD_DEFS: Array<{
  key: string;
  label: string;
  isSecret: boolean;
  category: SettingCategory;
}> = [
  { key: 'NEXT_PUBLIC_SUPABASE_URL', label: 'Supabase Project URL', isSecret: false, category: 'api' },
  { key: 'SUPABASE_SERVICE_ROLE_KEY', label: 'Supabase Service Role Key', isSecret: true, category: 'api' },
  { key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY', label: 'Supabase Anon Key', isSecret: false, category: 'api' },
  { key: 'FRED_API_KEY', label: 'Federal Reserve (FRED) API Key', isSecret: true, category: 'api' },
  { key: 'FDIC_API_ENDPOINT', label: 'US FDIC BankFind API Endpoint', isSecret: false, category: 'api' },
  { key: 'CUSTOM_RATES_API_URL', label: 'Custom Bank Rate Feed URL', isSecret: false, category: 'api' },
  { key: 'AFFILIATE_API_KEY', label: 'Affiliate / Rate Feed API Key', isSecret: true, category: 'api' },
  { key: 'ADSENSE_PUBLISHER_ID', label: 'Google AdSense Publisher ID', isSecret: false, category: 'analytics' },
  { key: 'GA_MEASUREMENT_ID', label: 'Google Analytics 4 Measurement ID', isSecret: false, category: 'analytics' },
];

export async function getAdminDashboardSnapshot() {
  await requireAdminSession();

  const [settingsRaw, banks, states, articles, compliance, supaStatus, macro] = await Promise.all([
    getAllSettingsRaw(),
    getAllBanks(),
    getAllStateRates(),
    getAllArticles(true),
    getComplianceSettings(),
    testSupabaseConnection(),
    getLiveMacroRates(),
  ]);

  const creds = resolveSupabaseCredentials();
  const vaultFields: Record<string, ApiVaultField> = {};

  for (const def of VAULT_FIELD_DEFS) {
    const rawVal = settingsRaw[def.key]?.value || '';
    const hasValue = Boolean(rawVal && rawVal.trim().length > 0);
    const envVal = process.env[def.key] || '';
    const source = !hasValue
      ? 'unset'
      : envVal && envVal === rawVal
      ? 'env'
      : creds.configured
      ? 'supabase'
      : 'local';

    vaultFields[def.key] = {
      key: def.key,
      label: def.label,
      maskedValue: def.isSecret ? maskSecret(rawVal) : rawVal,
      hasValue,
      isSecret: def.isSecret,
      source,
      updatedAt: settingsRaw[def.key]?.updated_at,
    };
  }

  return {
    vaultFields,
    supabaseStatus: supaStatus,
    macro,
    lastSyncAt: settingsRaw.LAST_SYNC_TIMESTAMP?.value || macro.syncedAt,
    banks,
    states,
    articles,
    compliance,
  };
}

export async function unmaskSettingAction(key: string): Promise<{ value: string }> {
  await requireAdminSession();
  const allowed = VAULT_FIELD_DEFS.some((d) => d.key === key);
  if (!allowed) {
    throw new Error('Invalid setting key');
  }
  const value = await getEffectiveSetting(key);
  return { value };
}

export async function saveApiVaultSlotAction(
  entries: Array<{ key: string; value: string; category?: SettingCategory; isSecret?: boolean }>
) {
  await requireAdminSession();
  const result = await saveSettingsBatch(
    entries.map((e) => {
      const def = VAULT_FIELD_DEFS.find((d) => d.key === e.key);
      return {
        key: e.key,
        value: e.value.trim(),
        category: e.category || def?.category || 'api',
        is_secret: e.isSecret ?? def?.isSecret ?? false,
      };
    })
  );

  revalidateSitePaths();
  const supabaseStatus = await testSupabaseConnection();
  return {
    success: true,
    savedToSupabase: result.savedToSupabase,
    warning: result.error,
    supabaseStatus,
  };
}

export async function testSupabaseConnectionAction(url?: string, serviceKey?: string) {
  await requireAdminSession();
  return testSupabaseConnection(url, serviceKey);
}

export async function testFredSyncAction(overrideKey?: string) {
  await requireAdminSession();
  const effectiveKey =
    overrideKey && !overrideKey.startsWith('••••••') ? overrideKey.trim() : undefined;

  if (effectiveKey) {
    await saveSettingsBatch([
      { key: 'FRED_API_KEY', value: effectiveKey, category: 'api', is_secret: true },
    ]);
  }

  const macro = await getLiveMacroRates(effectiveKey);
  revalidateSitePaths();
  return {
    success: true,
    macro,
  };
}

export async function verifyFdicCertsAction() {
  await requireAdminSession();
  const result = await verifyAllBankFdicCerts();
  const banks = await getAllBanks();
  revalidateSitePaths();
  return {
    success: true,
    ...result,
    banks,
  };
}

export async function testCustomFeedAction(overrideUrl?: string, overrideKey?: string) {
  await requireAdminSession();
  const cleanKey =
    overrideKey && !overrideKey.startsWith('••••••') ? overrideKey.trim() : undefined;
  const result = await syncCustomRateFeed(overrideUrl, cleanKey);
  const banks = await getAllBanks();
  revalidateSitePaths();
  return {
    success: true,
    ...result,
    banks,
  };
}

// ------------------------------------------------------------------------------
// Bank Rates CRUD Actions
// ------------------------------------------------------------------------------
export async function createBankRateAction(input: Partial<AdminBankRate>) {
  await requireAdminSession();
  const res = await createBankRate(input);
  revalidateSitePaths();
  const banks = await getAllBanks();
  return { success: true, bank: res.bank, source: res.source, banks };
}

export async function updateBankRateAction(
  idOrSlug: string,
  updates: Partial<AdminBankRate>
) {
  await requireAdminSession();
  const res = await updateBankRate(idOrSlug, updates);
  if (!res.bank) {
    return { success: false, error: res.error || 'Bank not found' };
  }
  revalidateSitePaths();
  const banks = await getAllBanks();
  return { success: true, bank: res.bank, source: res.source, banks };
}

export async function deleteBankRateAction(idOrSlug: string) {
  await requireAdminSession();
  const res = await deleteBankRate(idOrSlug);
  revalidateSitePaths();
  const banks = await getAllBanks();
  return { success: res.deleted, source: res.source, banks };
}

// ------------------------------------------------------------------------------
// 50-State Rates Actions
// ------------------------------------------------------------------------------
export async function updateStateRateAction(
  stateCodeOrSlug: string,
  updates: Partial<AdminStateRate>
) {
  await requireAdminSession();
  const res = await updateStateRateRecord(stateCodeOrSlug, updates);
  revalidateSitePaths();
  revalidatePath(`/rates/${stateCodeOrSlug}`);
  return {
    success: Boolean(res.state),
    state: res.state,
    source: res.source,
  };
}

// ------------------------------------------------------------------------------
// WordPress-Style Articles & Guides CMS Actions
// ------------------------------------------------------------------------------
export async function saveArticleAction(article: Partial<CmsArticle> & { id?: string }) {
  await requireAdminSession();
  const res = await saveCmsArticle(article);
  revalidateSitePaths();
  revalidatePath(`/learn/${res.article.slug}`);
  const articles = await getAllArticles(true);
  return {
    success: true,
    article: res.article,
    source: res.source,
    articles,
  };
}

export async function deleteArticleAction(idOrSlug: string) {
  await requireAdminSession();
  const res = await deleteCmsArticle(idOrSlug);
  revalidateSitePaths();
  const articles = await getAllArticles(true);
  return {
    success: res.deleted,
    source: res.source,
    articles,
  };
}

// ------------------------------------------------------------------------------
// Site-Wide Compliance & Disclosures Actions
// ------------------------------------------------------------------------------
export async function saveComplianceSettingsAction(payload: ComplianceSettings) {
  await requireAdminSession();
  const res = await saveSettingsBatch([
    {
      key: 'FTC_DISCLOSURE_SHORT',
      value: payload.ftcDisclosureShort,
      category: 'compliance',
      is_secret: false,
    },
    {
      key: 'FTC_DISCLOSURE_FULL',
      value: payload.ftcDisclosureFull,
      category: 'compliance',
      is_secret: false,
    },
    {
      key: 'VERIFICATION_AUDIT_TIMESTAMP',
      value: payload.verificationAuditTimestamp,
      category: 'compliance',
      is_secret: false,
    },
    {
      key: 'FOOTER_LEGAL_DISCLAIMER',
      value: payload.footerLegalDisclaimer,
      category: 'compliance',
      is_secret: false,
    },
  ]);

  revalidateSitePaths();
  return {
    success: true,
    savedToSupabase: res.savedToSupabase,
    compliance: await getComplianceSettings(),
  };
}

// ------------------------------------------------------------------------------
// One-Click Seed Initial Verified US Data
// ------------------------------------------------------------------------------
export async function seedInitialDataAction() {
  await requireAdminSession();
  const seedResult = await seedInitialVerifiedData();
  revalidateSitePaths();
  const [banks, states, articles, compliance] = await Promise.all([
    getAllBanks(),
    getAllStateRates(),
    getAllArticles(true),
    getComplianceSettings(),
  ]);
  return {
    ...seedResult,
    banks,
    states,
    articles,
    compliance,
  };
}
