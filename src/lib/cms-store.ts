import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  BANK_OFFERS,
  LEARN_ARTICLES,
  US_STATES,
} from '@/data/usayieldData';
import type {
  AdminBankRate,
  AdminStateRate,
  AnalyticsSettings,
  CmsArticle,
  ComplianceSettings,
  SettingCategory,
  SystemSettingRecord,
} from '@/lib/cms-types';

// ------------------------------------------------------------------------------
// Local JSON Store Fallback (for local dev before Supabase is connected)
// ------------------------------------------------------------------------------
const LOCAL_STORE_PATH = path.join(process.cwd(), '.usayield-cms-data.json');

interface LocalCmsStore {
  settings: Record<string, SystemSettingRecord>;
  banks: AdminBankRate[];
  states: AdminStateRate[];
  articles: CmsArticle[];
  seeded: boolean;
}

export const DEFAULT_COMPLIANCE: ComplianceSettings = {
  ftcDisclosureShort:
    'USAYield is an independent comparison service. We may receive partner compensation which keeps our tools free.',
  ftcDisclosureFull:
    'USAYield.com is an independent rate comparison platform and publisher. We may receive compensation from the financial institutions, banks, or partner platforms that appear on this site. This compensation may impact how and where products appear, including the order in which they appear within listing tables. However, this compensation does not influence our objective calculations, mathematical models, editorial integrity, or the rate data reported.',
  verificationAuditTimestamp: 'Audited Daily • Updated Dec 2026',
  footerLegalDisclaimer:
    'Independent financial rate comparison platform. Deposits FDIC-insured up to $250,000 at partner banks. Rates are subject to change without notice.',
};

export const INITIAL_VERIFIED_BANKS_DATA: AdminBankRate[] = [
  {
    id: 'ally-bank-cd-12',
    slug: 'ally-bank',
    bank_name: 'Ally Bank',
    brand_domain: 'ally.com',
    logo_url: '',
    initials: 'AL',
    account_name: '12-Month High Yield CD',
    account_type: 'CD',
    apy: 4.70,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: 12,
    fdic_cert: '57803',
    fdic_verified: true,
    fdic_institution_name: 'Ally Bank',
    rating: 4.9,
    affiliate_url: 'https://www.ally.com',
    editorial_badge: 'Top Overall CD',
    key_features: ['No minimum opening deposit', '10-day best rate guarantee', 'FDIC Cert #57803'],
    compounding_frequency: 'Daily',
    customer_support: '24/7 US-Based Phone & Chat',
    is_featured: true,
    benchmark_spread: 0.12,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'cit-bank-platinum-savings',
    slug: 'cit-bank',
    bank_name: 'CIT Bank',
    brand_domain: 'cit.com',
    logo_url: '',
    initials: 'CB',
    account_name: 'Platinum Savings Account',
    account_type: 'HYSA',
    apy: 4.85,
    min_deposit: 100,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '11063',
    fdic_verified: true,
    fdic_institution_name: 'First-Citizens Bank & Trust Company',
    rating: 4.8,
    affiliate_url: 'https://www.cit.com',
    editorial_badge: 'Highest APY',
    key_features: ['Daily compounding interest', 'Division of First Citizens Bank', 'FDIC Cert #11063'],
    compounding_frequency: 'Daily',
    customer_support: 'Mon-Fri 9am-9pm ET',
    is_featured: true,
    benchmark_spread: 0.27,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'sofi-checking-savings',
    slug: 'sofi',
    bank_name: 'SoFi Bank',
    brand_domain: 'sofi.com',
    logo_url: '',
    initials: 'SF',
    account_name: 'High-Yield Checking & Savings',
    account_type: 'HYSA',
    apy: 4.50,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '26881',
    fdic_verified: true,
    fdic_institution_name: 'SoFi Bank, National Association',
    rating: 4.8,
    affiliate_url: 'https://www.sofi.com',
    editorial_badge: 'Best for Direct Deposit',
    key_features: ['Up to $2M FDIC insurance via network', 'Zero monthly fees', 'FDIC Cert #26881'],
    compounding_frequency: 'Daily',
    customer_support: 'Mon-Sun 5am-5pm PT',
    is_featured: true,
    benchmark_spread: -0.08,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'marcus-goldman-sachs-hysa',
    slug: 'marcus-by-goldman-sachs',
    bank_name: 'Marcus by Goldman Sachs',
    brand_domain: 'marcus.com',
    logo_url: '',
    initials: 'MG',
    account_name: 'Online Savings Account',
    account_type: 'HYSA',
    apy: 4.40,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '33124',
    fdic_verified: true,
    fdic_institution_name: 'Goldman Sachs Bank USA',
    rating: 4.9,
    affiliate_url: 'https://www.marcus.com',
    editorial_badge: 'Best Overall',
    key_features: ['No fees or minimum deposit', 'Same-day transfers under $100k', 'FDIC Cert #33124'],
    compounding_frequency: 'Daily',
    customer_support: '24/7 Phone & Digital',
    is_featured: false,
    benchmark_spread: -0.18,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'discover-bank-cd-24',
    slug: 'discover-bank',
    bank_name: 'Discover Bank',
    brand_domain: 'discover.com',
    logo_url: '',
    initials: 'DB',
    account_name: '24-Month Term CD',
    account_type: 'CD',
    apy: 4.45,
    min_deposit: 2500,
    monthly_fee: 0,
    cd_term_months: 24,
    fdic_cert: '5649',
    fdic_verified: true,
    fdic_institution_name: 'Discover Bank',
    rating: 4.8,
    affiliate_url: 'https://www.discover.com',
    editorial_badge: 'Best 2-Year Term CD',
    key_features: ['Fixed APY guaranteed for 24 months', 'US-based 24/7 customer support', 'FDIC Cert #5649'],
    compounding_frequency: 'Daily',
    customer_support: '24/7 100% US-Based',
    is_featured: false,
    benchmark_spread: -0.13,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'synchrony-bank-hysa',
    slug: 'synchrony-bank',
    bank_name: 'Synchrony Bank',
    brand_domain: 'synchronybank.com',
    logo_url: '',
    initials: 'SY',
    account_name: 'High Yield Savings',
    account_type: 'HYSA',
    apy: 4.30,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '27314',
    fdic_verified: true,
    fdic_institution_name: 'Synchrony Bank',
    rating: 4.6,
    affiliate_url: 'https://www.synchronybank.com',
    editorial_badge: 'Best with Optional ATM Card',
    key_features: ['Optional ATM card access', 'No monthly fees', 'FDIC Cert #27314'],
    compounding_frequency: 'Daily',
    customer_support: 'Mon-Fri 8am-10pm ET',
    is_featured: false,
    benchmark_spread: -0.28,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'capital-one-360-performance',
    slug: 'capital-one',
    bank_name: 'Capital One',
    brand_domain: 'capitalone.com',
    logo_url: '',
    initials: 'CO',
    account_name: '360 Performance Savings',
    account_type: 'HYSA',
    apy: 4.25,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '33954',
    fdic_verified: true,
    fdic_institution_name: 'Capital One, National Association',
    rating: 4.7,
    affiliate_url: 'https://www.capitalone.com',
    editorial_badge: 'Best Digital/Branch Hybrid',
    key_features: ['Branch access at Capital One Cafés', 'Automatic savings rules', 'FDIC Cert #33954'],
    compounding_frequency: 'Daily',
    customer_support: '8am-11pm ET 7 Days/Week',
    is_featured: false,
    benchmark_spread: -0.33,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'everbank-performance-savings',
    slug: 'everbank',
    bank_name: 'EverBank',
    brand_domain: 'everbank.com',
    logo_url: '',
    initials: 'EB',
    account_name: 'Performance Savings',
    account_type: 'HYSA',
    apy: 4.75,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: null,
    fdic_cert: '34775',
    fdic_verified: true,
    fdic_institution_name: 'EverBank, National Association',
    rating: 4.6,
    affiliate_url: 'https://www.everbank.com',
    editorial_badge: 'Top Rate Stability',
    key_features: ['No monthly fee', 'Consistent top-decile yield', 'FDIC Cert #34775'],
    compounding_frequency: 'Daily',
    customer_support: 'Mon-Fri 8am-8pm ET',
    is_featured: false,
    benchmark_spread: 0.17,
    updated_at: '2026-12-01T12:00:00Z',
  },
  {
    id: 'synchrony-bank-cd-6m',
    slug: 'synchrony-bank-cd-6m',
    bank_name: 'Synchrony Bank',
    brand_domain: 'synchronybank.com',
    logo_url: '',
    initials: 'SY',
    account_name: '6-Month Fixed CD',
    account_type: 'CD',
    apy: 4.90,
    min_deposit: 0,
    monthly_fee: 0,
    cd_term_months: 6,
    fdic_cert: '27314',
    fdic_verified: true,
    fdic_institution_name: 'Synchrony Bank',
    rating: 4.7,
    affiliate_url: 'https://www.synchronybank.com',
    editorial_badge: 'Top Short-Term CD',
    key_features: ['6-month short term lock', 'No minimum deposit', 'FDIC Cert #27314'],
    compounding_frequency: 'Daily',
    customer_support: 'Mon-Fri 8am-10pm ET',
    is_featured: false,
    benchmark_spread: 0.32,
    updated_at: '2026-12-01T12:00:00Z',
  },
];

export const INITIAL_VERIFIED_STATES_DATA: AdminStateRate[] = US_STATES.map((s) => ({
  state_code: s.abbreviation,
  state_name: s.name,
  slug: s.slug,
  region: s.region,
  state_tax_rate: s.hasStateIncomeTax ? parseFloat(s.topMarginalRate) || 4.5 : 0.0,
  local_avg_apy: s.localizedSummaryStats.avgLocalBranchApy,
  top_available_apy: 4.85,
  custom_badge: s.hasStateIncomeTax ? '' : '0% State Tax',
  custom_notes: s.stateTaxNote,
  updated_at: '2026-12-01T12:00:00Z',
}));

function mapLegacyCategory(cat: string): string {
  switch (cat) {
    case 'Fundamentals':
    case 'Banking Strategy':
      return 'Savings Guide';
    case 'Account Comparison':
      return 'Rate Strategy';
    case 'Security & Regulations':
      return 'Safety & FDIC';
    default:
      return cat;
  }
}

export function buildInitialCmsArticles(): CmsArticle[] {
  const now = '2026-12-01T12:00:00Z';
  return LEARN_ARTICLES.map((art, index) => {
    const mdLines: string[] = [art.content.lead, ''];
    for (const sec of art.content.sections) {
      mdLines.push(`## ${sec.heading}`, '');
      for (const p of sec.body) {
        mdLines.push(p, '');
      }
      if (sec.keyPoints && sec.keyPoints.length > 0) {
        for (const kp of sec.keyPoints) {
          mdLines.push(`- ${kp}`);
        }
        mdLines.push('');
      }
      if (sec.callout) {
        mdLines.push(`> **${sec.callout.title}:** ${sec.callout.text}`, '');
      }
    }
    if (art.content.faqs && art.content.faqs.length > 0) {
      mdLines.push('## Frequently Asked Questions', '');
      for (const f of art.content.faqs) {
        mdLines.push(`### ${f.q}`, '', f.a, '');
      }
    }

    return {
      id: `seed-article-${index + 1}`,
      slug: art.slug,
      title: art.title,
      category: mapLegacyCategory(art.category),
      excerpt: art.description,
      content: mdLines.join('\n').trim(),
      read_time: parseInt(art.readTime, 10) || 5,
      meta_title: `${art.title} | USAYield Guide`,
      meta_description: art.description,
      author: art.author || 'USAYield Research Desk',
      author_role: art.authorRole || 'Banking & Yield Analysts',
      reviewed_by: art.reviewedBy || 'Independent Rate Review Board',
      status: 'published',
      published_at: now,
      created_at: now,
      updated_at: now,
    };
  });
}

function buildDefaultSettingsRecords(): Record<string, SystemSettingRecord> {
  const now = new Date().toISOString();
  const entries: Array<Omit<SystemSettingRecord, 'updated_at'>> = [
    {
      key: 'NEXT_PUBLIC_SUPABASE_URL',
      value: '',
      category: 'api',
      is_secret: false,
      description: 'Supabase Project URL',
    },
    {
      key: 'SUPABASE_SERVICE_ROLE_KEY',
      value: '',
      category: 'api',
      is_secret: true,
      description: 'Supabase Service Role Secret Key',
    },
    {
      key: 'NEXT_PUBLIC_SUPABASE_ANON_KEY',
      value: '',
      category: 'api',
      is_secret: false,
      description: 'Supabase Public Anon Key',
    },
    {
      key: 'FRED_API_KEY',
      value: '',
      category: 'api',
      is_secret: true,
      description: 'Federal Reserve Economic Data (FRED) API Key',
    },
    {
      key: 'FDIC_API_ENDPOINT',
      value: 'https://banks.data.fdic.gov/api/institutions',
      category: 'api',
      is_secret: false,
      description: 'Official US FDIC BankFind Institutions API Endpoint',
    },
    {
      key: 'CUSTOM_RATES_API_URL',
      value: '',
      category: 'api',
      is_secret: false,
      description: 'Optional External JSON / Affiliate Bank Rate Feed URL',
    },
    {
      key: 'AFFILIATE_API_KEY',
      value: '',
      category: 'api',
      is_secret: true,
      description: 'Optional Affiliate / Rate Feed Bearer API Key',
    },
    {
      key: 'ADSENSE_PUBLISHER_ID',
      value: '',
      category: 'analytics',
      is_secret: false,
      description: 'Google AdSense Publisher ID (ca-pub-...)',
    },
    {
      key: 'GA_MEASUREMENT_ID',
      value: '',
      category: 'analytics',
      is_secret: false,
      description: 'Google Analytics 4 Measurement ID (G-...)',
    },
    {
      key: 'FTC_DISCLOSURE_SHORT',
      value: DEFAULT_COMPLIANCE.ftcDisclosureShort,
      category: 'compliance',
      is_secret: false,
      description: 'Short FTC Advertiser Disclosure displayed below comparison hero',
    },
    {
      key: 'FTC_DISCLOSURE_FULL',
      value: DEFAULT_COMPLIANCE.ftcDisclosureFull,
      category: 'compliance',
      is_secret: false,
      description: 'Full FTC Advertiser Disclosure text for disclosure modal & /disclaimer',
    },
    {
      key: 'VERIFICATION_AUDIT_TIMESTAMP',
      value: DEFAULT_COMPLIANCE.verificationAuditTimestamp,
      category: 'compliance',
      is_secret: false,
      description: 'Verification Board audit timestamp badge text',
    },
    {
      key: 'FOOTER_LEGAL_DISCLAIMER',
      value: DEFAULT_COMPLIANCE.footerLegalDisclaimer,
      category: 'compliance',
      is_secret: false,
      description: 'Global Footer legal disclaimer copy',
    },
  ];

  const out: Record<string, SystemSettingRecord> = {};
  for (const e of entries) {
    out[e.key] = { ...e, updated_at: now };
  }
  return out;
}

// ------------------------------------------------------------------------------
// Local JSON Store Helpers
// ------------------------------------------------------------------------------
let inMemoryStore: LocalCmsStore | null = null;

function readLocalStore(): LocalCmsStore {
  if (inMemoryStore) return inMemoryStore;

  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<LocalCmsStore>;
      inMemoryStore = {
        settings: { ...buildDefaultSettingsRecords(), ...(parsed.settings || {}) },
        banks: Array.isArray(parsed.banks) && parsed.banks.length > 0 ? parsed.banks : [...INITIAL_VERIFIED_BANKS_DATA],
        states: Array.isArray(parsed.states) && parsed.states.length > 0 ? parsed.states : [...INITIAL_VERIFIED_STATES_DATA],
        articles: Array.isArray(parsed.articles) && parsed.articles.length > 0 ? parsed.articles : buildInitialCmsArticles(),
        seeded: Boolean(parsed.seeded),
      };
      return inMemoryStore;
    }
  } catch {
    // Fallback to fresh seed store
  }

  inMemoryStore = {
    settings: buildDefaultSettingsRecords(),
    banks: [...INITIAL_VERIFIED_BANKS_DATA],
    states: [...INITIAL_VERIFIED_STATES_DATA],
    articles: buildInitialCmsArticles(),
    seeded: false,
  };
  return inMemoryStore;
}

function writeLocalStore(store: LocalCmsStore): void {
  inMemoryStore = store;
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // On read-only serverless environments, keep inMemoryStore
  }
}

// ------------------------------------------------------------------------------
// Dynamic Supabase Client Resolution (env OR local vault override)
// ------------------------------------------------------------------------------
export function resolveSupabaseCredentials(): {
  url: string;
  serviceKey: string;
  anonKey: string;
  configured: boolean;
} {
  const local = readLocalStore();
  const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
  const envService = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const envAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

  const localUrl = local.settings.NEXT_PUBLIC_SUPABASE_URL?.value || '';
  const localService = local.settings.SUPABASE_SERVICE_ROLE_KEY?.value || '';
  const localAnon = local.settings.NEXT_PUBLIC_SUPABASE_ANON_KEY?.value || '';

  const pickValid = (a: string, b: string) => {
    if (a && !a.includes('your-project-id') && !a.includes('your-anon-key') && !a.includes('your-service-role-key')) {
      return a;
    }
    if (b && !b.includes('your-project-id') && !b.includes('your-anon-key') && !b.includes('your-service-role-key')) {
      return b;
    }
    return '';
  };

  const url = pickValid(localUrl, envUrl);
  const serviceKey = pickValid(localService, envService);
  const anonKey = pickValid(localAnon, envAnon);

  const configured = Boolean(
    url &&
      url.startsWith('http') &&
      (serviceKey || anonKey)
  );

  return { url, serviceKey, anonKey, configured };
}

export function getDynamicSupabaseClient(admin = false): SupabaseClient | null {
  const { url, serviceKey, anonKey, configured } = resolveSupabaseCredentials();
  if (!configured) return null;
  const key = admin ? (serviceKey || anonKey) : (anonKey || serviceKey);
  if (!key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function testSupabaseConnection(overrideUrl?: string, overrideKey?: string): Promise<{
  connected: boolean;
  message: string;
  tablesReady?: boolean;
}> {
  const creds = resolveSupabaseCredentials();
  const url = overrideUrl?.trim() || creds.url;
  const key = overrideKey?.trim() || creds.serviceKey || creds.anonKey;

  if (!url || !key || !url.startsWith('http') || url.includes('your-project-id')) {
    return {
      connected: false,
      message: 'Supabase URL and Service Role Key are not configured yet (using verified local fallback).',
    };
  }

  try {
    const client = createClient(url, key, { auth: { persistSession: false } });
    const { error } = await client.from('bank_rates').select('id').limit(1);
    if (error) {
      if (error.message.includes('relation') || error.message.includes('does not exist') || error.code === '42P01') {
        return {
          connected: true,
          tablesReady: false,
          message: 'Connected to Supabase project, but schema tables are not migrated yet. Run supabase/schema.sql in SQL Editor.',
        };
      }
      return {
        connected: false,
        message: `Supabase error: ${error.message}`,
      };
    }
    return {
      connected: true,
      tablesReady: true,
      message: 'Connected ✓ Supabase PostgreSQL & schema tables verified.',
    };
  } catch (err: any) {
    return {
      connected: false,
      message: err?.message || 'Unable to reach Supabase host.',
    };
  }
}

// ------------------------------------------------------------------------------
// Settings & API Vault Operations
// ------------------------------------------------------------------------------
export function maskSecret(val: string): string {
  if (!val) return '';
  if (val.length <= 8) return '••••••••';
  return `••••••${val.slice(-4)}`;
}

export async function getAllSettingsRaw(): Promise<Record<string, SystemSettingRecord>> {
  const store = readLocalStore();
  const merged: Record<string, SystemSettingRecord> = { ...store.settings };

  // Overlay process.env if setting value is empty
  const envKeys = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'FRED_API_KEY',
    'CUSTOM_RATES_API_URL',
    'AFFILIATE_API_KEY',
    'ADSENSE_PUBLISHER_ID',
    'GA_MEASUREMENT_ID',
  ];

  for (const key of envKeys) {
    const envVal = process.env[key];
    if (
      envVal &&
      !envVal.includes('your_fred_api_key_here') &&
      !envVal.includes('your-project-id') &&
      !envVal.includes('your-anon-key') &&
      !envVal.includes('your-service-role-key') &&
      (!merged[key] || !merged[key].value)
    ) {
      merged[key] = {
        ...(merged[key] || {
          key,
          category: key.includes('ADSENSE') || key.includes('GA_') ? 'analytics' : 'api',
          is_secret: key.includes('KEY') || key.includes('SECRET'),
        }),
        value: envVal,
        updated_at: merged[key]?.updated_at || new Date().toISOString(),
      };
    }
  }

  // Overlay Supabase system_settings rows if connected
  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const { data, error } = await client.from('system_settings').select('*');
      if (!error && Array.isArray(data)) {
        for (const row of data as SystemSettingRecord[]) {
          if (row.value !== '' || !merged[row.key]?.value) {
            merged[row.key] = row;
          }
        }
      }
    } catch {
      // Fall back silently
    }
  }

  return merged;
}

export async function getEffectiveSetting(key: string): Promise<string> {
  const all = await getAllSettingsRaw();
  return all[key]?.value || '';
}

export async function saveSettingsBatch(
  updates: Array<{
    key: string;
    value: string;
    category?: SettingCategory;
    is_secret?: boolean;
    description?: string;
  }>
): Promise<{ savedToSupabase: boolean; error?: string }> {
  const now = new Date().toISOString();
  const store = readLocalStore();

  const rowsToSave: SystemSettingRecord[] = [];
  for (const item of updates) {
    // Ignore untouched masked placeholders
    if (item.value.startsWith('••••••')) continue;

    const existing = store.settings[item.key];
    const record: SystemSettingRecord = {
      key: item.key,
      value: item.value,
      category: item.category || existing?.category || 'general',
      is_secret: item.is_secret ?? existing?.is_secret ?? false,
      description: item.description ?? existing?.description ?? '',
      updated_at: now,
    };
    store.settings[item.key] = record;
    rowsToSave.push(record);
  }

  writeLocalStore(store);

  const client = getDynamicSupabaseClient(true);
  if (client && rowsToSave.length > 0) {
    // Do not try to save Supabase bootstrap URL/Service Role inside Supabase if they are only local connection keys,
    // though storing non-bootstrap settings in system_settings works great.
    const dbRows = rowsToSave.filter(
      (r) =>
        r.key !== 'SUPABASE_SERVICE_ROLE_KEY' &&
        r.key !== 'NEXT_PUBLIC_SUPABASE_URL' &&
        r.key !== 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
    );
    if (dbRows.length > 0) {
      try {
        const { error } = await client
          .from('system_settings')
          .upsert(dbRows, { onConflict: 'key' });
        if (error) {
          return { savedToSupabase: false, error: error.message };
        }
        return { savedToSupabase: true };
      } catch (err: any) {
        return { savedToSupabase: false, error: err?.message };
      }
    }
    return { savedToSupabase: true };
  }

  return { savedToSupabase: false };
}

export async function getComplianceSettings(): Promise<ComplianceSettings> {
  const all = await getAllSettingsRaw();
  return {
    ftcDisclosureShort: all.FTC_DISCLOSURE_SHORT?.value || DEFAULT_COMPLIANCE.ftcDisclosureShort,
    ftcDisclosureFull: all.FTC_DISCLOSURE_FULL?.value || DEFAULT_COMPLIANCE.ftcDisclosureFull,
    verificationAuditTimestamp:
      all.VERIFICATION_AUDIT_TIMESTAMP?.value || DEFAULT_COMPLIANCE.verificationAuditTimestamp,
    footerLegalDisclaimer:
      all.FOOTER_LEGAL_DISCLAIMER?.value || DEFAULT_COMPLIANCE.footerLegalDisclaimer,
    updatedAt: all.FTC_DISCLOSURE_SHORT?.updated_at || all.FOOTER_LEGAL_DISCLAIMER?.updated_at,
  };
}

export async function getAnalyticsSettings(): Promise<AnalyticsSettings> {
  const all = await getAllSettingsRaw();
  return {
    adsensePublisherId: all.ADSENSE_PUBLISHER_ID?.value || '',
    gaMeasurementId: all.GA_MEASUREMENT_ID?.value || '',
  };
}

// ------------------------------------------------------------------------------
// Bank Rates CRUD
// ------------------------------------------------------------------------------
function normalizeAccountType(t?: string | null): 'HYSA' | 'CD' {
  if (!t) return 'HYSA';
  return t.toUpperCase() === 'CD' ? 'CD' : 'HYSA';
}

function mapDbRowToAdminBank(row: any): AdminBankRate {
  return {
    id: String(row.id),
    slug: String(row.slug),
    bank_name: String(row.bank_name),
    brand_domain: row.brand_domain || `${row.slug}.com`,
    logo_url: row.logo_url || '',
    initials:
      row.initials ||
      String(row.bank_name)
        .split(' ')
        .map((w: string) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase(),
    account_name: String(row.account_name || 'High-Yield Account'),
    account_type: normalizeAccountType(row.account_type),
    apy: Number(row.apy),
    min_deposit: Number(row.min_deposit || 0),
    monthly_fee: Number(row.monthly_fee || 0),
    cd_term_months: row.cd_term_months ?? row.term_months ?? null,
    fdic_cert: String(row.fdic_cert || ''),
    fdic_verified: Boolean(row.fdic_verified),
    fdic_verified_at: row.fdic_verified_at || null,
    fdic_institution_name: row.fdic_institution_name || null,
    rating: Number(row.rating || 4.8),
    affiliate_url: String(row.affiliate_url || 'https://usayield.com'),
    editorial_badge: row.editorial_badge || '',
    key_features: Array.isArray(row.key_features) ? row.key_features : [],
    compounding_frequency: row.compounding_frequency === 'Monthly' ? 'Monthly' : 'Daily',
    customer_support: row.customer_support || '24/7 Phone & Digital',
    is_featured: Boolean(row.is_featured),
    benchmark_spread: row.benchmark_spread != null ? Number(row.benchmark_spread) : null,
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

export async function getAllBanks(): Promise<AdminBankRate[]> {
  const client = getDynamicSupabaseClient(false);
  if (client) {
    try {
      const { data, error } = await client
        .from('bank_rates')
        .select('*')
        .order('apy', { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map(mapDbRowToAdminBank);
      }
    } catch {
      // Fallback to local store
    }
  }

  const store = readLocalStore();
  return [...store.banks].sort((a, b) => Number(b.apy) - Number(a.apy));
}

export async function createBankRate(input: Partial<AdminBankRate>): Promise<{
  bank: AdminBankRate;
  source: 'supabase' | 'local';
}> {
  const now = new Date().toISOString();
  const bankName = String(input.bank_name || 'New Bank').trim();
  const accountType = normalizeAccountType(input.account_type);
  const cdTerm = accountType === 'CD' ? Number(input.cd_term_months || 12) : null;
  const rawSlug =
    input.slug?.trim() ||
    `${bankName}-${accountType}${cdTerm ? `-${cdTerm}m` : ''}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const newRecord: AdminBankRate = {
    id: crypto.randomUUID(),
    slug: rawSlug,
    bank_name: bankName,
    brand_domain: input.brand_domain || `${rawSlug.split('-')[0]}.com`,
    logo_url: input.logo_url?.trim() || '',
    initials:
      input.initials?.trim().toUpperCase() ||
      bankName
        .split(' ')
        .map((w) => w[0])
        .slice(0, 2)
        .join('')
        .toUpperCase(),
    account_name:
      input.account_name?.trim() ||
      (accountType === 'CD' ? `${cdTerm || 12}-Month Fixed CD` : 'High-Yield Savings Account'),
    account_type: accountType,
    apy: Number(input.apy ?? 4.5),
    min_deposit: Number(input.min_deposit ?? 0),
    monthly_fee: Number(input.monthly_fee ?? 0),
    cd_term_months: cdTerm,
    fdic_cert: String(input.fdic_cert || '').trim(),
    fdic_verified: Boolean(input.fdic_verified),
    fdic_verified_at: input.fdic_verified_at || null,
    fdic_institution_name: input.fdic_institution_name || null,
    rating: Number(input.rating ?? 4.7),
    affiliate_url: String(input.affiliate_url || 'https://usayield.com').trim(),
    editorial_badge: input.editorial_badge?.trim() || '',
    key_features: input.key_features?.length
      ? input.key_features
      : ['FDIC insured up to $250,000', 'Daily compounding interest', 'Zero hidden fees'],
    compounding_frequency: input.compounding_frequency || 'Daily',
    customer_support: input.customer_support || '24/7 Digital Support',
    is_featured: Boolean(input.is_featured),
    updated_at: now,
  };

  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const dbPayload = {
        slug: newRecord.slug,
        bank_name: newRecord.bank_name,
        brand_domain: newRecord.brand_domain,
        logo_url: newRecord.logo_url || null,
        initials: newRecord.initials,
        account_name: newRecord.account_name,
        account_type: newRecord.account_type,
        apy: newRecord.apy,
        min_deposit: newRecord.min_deposit,
        monthly_fee: newRecord.monthly_fee,
        term_months: newRecord.cd_term_months,
        cd_term_months: newRecord.cd_term_months,
        fdic_cert: newRecord.fdic_cert,
        affiliate_url: newRecord.affiliate_url,
        editorial_badge: newRecord.editorial_badge || null,
        rating: newRecord.rating,
        key_features: newRecord.key_features,
        compounding_frequency: newRecord.compounding_frequency,
        customer_support: newRecord.customer_support,
        is_featured: newRecord.is_featured,
        updated_at: now,
      };

      const { data, error } = await client
        .from('bank_rates')
        .insert([dbPayload])
        .select('*')
        .single();

      if (!error && data) {
        return { bank: mapDbRowToAdminBank(data), source: 'supabase' };
      }
    } catch {
      // Fallback to local
    }
  }

  const store = readLocalStore();
  // Ensure unique slug locally
  const duplicate = store.banks.some((b) => b.slug === newRecord.slug);
  if (duplicate) {
    newRecord.slug = `${newRecord.slug}-${Date.now().toString().slice(-4)}`;
  }
  store.banks.unshift(newRecord);
  writeLocalStore(store);
  return { bank: newRecord, source: 'local' };
}

export async function updateBankRate(
  idOrSlug: string,
  updates: Partial<AdminBankRate>
): Promise<{ bank: AdminBankRate | null; source: 'supabase' | 'local'; error?: string }> {
  const now = new Date().toISOString();
  const normalizedUpdates: Record<string, any> = { updated_at: now };

  if (updates.bank_name !== undefined) normalizedUpdates.bank_name = String(updates.bank_name).trim();
  if (updates.brand_domain !== undefined) normalizedUpdates.brand_domain = updates.brand_domain;
  if (updates.logo_url !== undefined) normalizedUpdates.logo_url = updates.logo_url;
  if (updates.initials !== undefined) normalizedUpdates.initials = updates.initials?.toUpperCase();
  if (updates.account_name !== undefined) normalizedUpdates.account_name = updates.account_name;
  if (updates.account_type !== undefined) normalizedUpdates.account_type = normalizeAccountType(updates.account_type);
  if (updates.apy !== undefined) normalizedUpdates.apy = Number(updates.apy);
  if (updates.min_deposit !== undefined) normalizedUpdates.min_deposit = Math.max(0, Number(updates.min_deposit));
  if (updates.monthly_fee !== undefined) normalizedUpdates.monthly_fee = Math.max(0, Number(updates.monthly_fee));
  if (updates.cd_term_months !== undefined) {
    normalizedUpdates.cd_term_months = updates.cd_term_months ? Number(updates.cd_term_months) : null;
    normalizedUpdates.term_months = normalizedUpdates.cd_term_months;
  }
  if (updates.fdic_cert !== undefined) normalizedUpdates.fdic_cert = String(updates.fdic_cert).trim();
  if (updates.fdic_verified !== undefined) normalizedUpdates.fdic_verified = Boolean(updates.fdic_verified);
  if (updates.fdic_verified_at !== undefined) normalizedUpdates.fdic_verified_at = updates.fdic_verified_at;
  if (updates.fdic_institution_name !== undefined) normalizedUpdates.fdic_institution_name = updates.fdic_institution_name;
  if (updates.rating !== undefined) normalizedUpdates.rating = Math.min(5, Math.max(1, Number(updates.rating)));
  if (updates.affiliate_url !== undefined) normalizedUpdates.affiliate_url = String(updates.affiliate_url).trim();
  if (updates.editorial_badge !== undefined) normalizedUpdates.editorial_badge = updates.editorial_badge;
  if (updates.is_featured !== undefined) normalizedUpdates.is_featured = Boolean(updates.is_featured);

  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      // Match by id if UUID-shaped, otherwise slug
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
      const { data, error } = await client
        .from('bank_rates')
        .update(normalizedUpdates)
        .eq(isUuid ? 'id' : 'slug', idOrSlug)
        .select('*')
        .single();

      if (!error && data) {
        return { bank: mapDbRowToAdminBank(data), source: 'supabase' };
      }
      if (error && !error.message.includes('0 rows')) {
        // Still fall through to check local
      }
    } catch {
      // Fallback to local
    }
  }

  const store = readLocalStore();
  const idx = store.banks.findIndex((b) => b.id === idOrSlug || b.slug === idOrSlug);
  if (idx === -1) {
    return { bank: null, source: 'local', error: 'Bank offer not found.' };
  }

  store.banks[idx] = {
    ...store.banks[idx],
    ...normalizedUpdates,
  };
  writeLocalStore(store);
  return { bank: store.banks[idx], source: 'local' };
}

export async function deleteBankRate(idOrSlug: string): Promise<{
  deleted: boolean;
  source: 'supabase' | 'local';
}> {
  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
      const { error } = await client
        .from('bank_rates')
        .delete()
        .eq(isUuid ? 'id' : 'slug', idOrSlug);
      if (!error) {
        return { deleted: true, source: 'supabase' };
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const before = store.banks.length;
  store.banks = store.banks.filter((b) => b.id !== idOrSlug && b.slug !== idOrSlug);
  writeLocalStore(store);
  return { deleted: store.banks.length < before, source: 'local' };
}

// ------------------------------------------------------------------------------
// State Rates (50 States) CRUD
// ------------------------------------------------------------------------------
export async function getAllStateRates(): Promise<AdminStateRate[]> {
  const client = getDynamicSupabaseClient(false);
  if (client) {
    try {
      const { data, error } = await client
        .from('state_rates')
        .select('*')
        .order('state_name', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row: any) => ({
          id: row.id,
          state_code: row.state_code,
          state_name: row.state_name,
          slug: row.slug,
          region: row.region,
          state_tax_rate: Number(row.state_tax_rate),
          local_avg_apy: Number(row.local_avg_apy),
          top_available_apy: Number(row.top_available_apy),
          custom_badge: row.custom_badge || '',
          custom_notes: row.custom_notes || '',
          updated_at: row.updated_at || new Date().toISOString(),
        }));
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  return [...store.states].sort((a, b) => a.state_name.localeCompare(b.state_name));
}

export async function updateStateRateRecord(
  stateCodeOrSlug: string,
  updates: Partial<AdminStateRate>
): Promise<{ state: AdminStateRate | null; source: 'supabase' | 'local' }> {
  const now = new Date().toISOString();
  const payload: Record<string, any> = { updated_at: now };
  if (updates.state_tax_rate !== undefined) payload.state_tax_rate = Number(updates.state_tax_rate);
  if (updates.local_avg_apy !== undefined) payload.local_avg_apy = Number(updates.local_avg_apy);
  if (updates.top_available_apy !== undefined) payload.top_available_apy = Number(updates.top_available_apy);
  if (updates.custom_badge !== undefined) payload.custom_badge = String(updates.custom_badge);
  if (updates.custom_notes !== undefined) payload.custom_notes = String(updates.custom_notes);

  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const keyCol = stateCodeOrSlug.length === 2 ? 'state_code' : 'slug';
      const { data, error } = await client
        .from('state_rates')
        .update(payload)
        .eq(keyCol, stateCodeOrSlug.length === 2 ? stateCodeOrSlug.toUpperCase() : stateCodeOrSlug)
        .select('*')
        .single();
      if (!error && data) {
        return {
          state: {
            ...data,
            state_tax_rate: Number(data.state_tax_rate),
            local_avg_apy: Number(data.local_avg_apy),
            top_available_apy: Number(data.top_available_apy),
          },
          source: 'supabase',
        };
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const idx = store.states.findIndex(
    (s) =>
      s.state_code.toLowerCase() === stateCodeOrSlug.toLowerCase() ||
      s.slug === stateCodeOrSlug.toLowerCase()
  );
  if (idx === -1) return { state: null, source: 'local' };

  store.states[idx] = {
    ...store.states[idx],
    ...payload,
  };
  writeLocalStore(store);
  return { state: store.states[idx], source: 'local' };
}

// ------------------------------------------------------------------------------
// WordPress-Style Articles & Guides CRUD
// ------------------------------------------------------------------------------
export async function getAllArticles(includeDrafts = false): Promise<CmsArticle[]> {
  const client = getDynamicSupabaseClient(includeDrafts);
  if (client) {
    try {
      let query = client
        .from('articles')
        .select('*')
        .order('updated_at', { ascending: false });

      if (!includeDrafts) {
        query = query.eq('status', 'published');
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((row: any) => ({
          id: String(row.id),
          slug: String(row.slug),
          title: String(row.title),
          category: String(row.category || 'Savings Guide'),
          excerpt: String(row.excerpt || ''),
          content: String(row.content || ''),
          read_time: Number(row.read_time || 5),
          meta_title: String(row.meta_title || row.title),
          meta_description: String(row.meta_description || row.excerpt || ''),
          author: String(row.author || 'USAYield Research Desk'),
          author_role: row.author_role || 'Banking & Yield Analysts',
          reviewed_by: row.reviewed_by || 'Independent Rate Review Board',
          status: row.status === 'draft' ? 'draft' : 'published',
          published_at: String(row.published_at || row.created_at || new Date().toISOString()),
          created_at: String(row.created_at || new Date().toISOString()),
          updated_at: String(row.updated_at || new Date().toISOString()),
        }));
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const list = includeDrafts
    ? store.articles
    : store.articles.filter((a) => a.status === 'published');
  return [...list].sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

export async function getArticleBySlug(
  slug: string,
  includeDrafts = false
): Promise<CmsArticle | null> {
  const all = await getAllArticles(includeDrafts);
  return all.find((a) => a.slug === slug) || null;
}

export async function saveCmsArticle(
  input: Partial<CmsArticle> & { id?: string }
): Promise<{ article: CmsArticle; source: 'supabase' | 'local' }> {
  const now = new Date().toISOString();
  const title = String(input.title || 'Untitled Guide').trim();
  const slug = String(
    input.slug?.trim() ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
  );

  const payload = {
    slug,
    title,
    category: String(input.category || 'Savings Guide'),
    excerpt: String(input.excerpt || '').trim(),
    content: String(input.content || '').trim(),
    read_time: Math.max(1, Number(input.read_time || 5)),
    meta_title: String(input.meta_title || `${title} | USAYield Guide`).trim(),
    meta_description: String(input.meta_description || input.excerpt || '').trim(),
    author: String(input.author || 'USAYield Research Desk').trim(),
    author_role: String(input.author_role || 'Banking & Yield Analysts'),
    reviewed_by: String(input.reviewed_by || 'Independent Rate Review Board'),
    status: (input.status === 'draft' ? 'draft' : 'published') as 'published' | 'draft',
    published_at: input.published_at || now,
    updated_at: now,
  };

  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const isUuid =
        input.id &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.id);

      if (isUuid) {
        const { data, error } = await client
          .from('articles')
          .update(payload)
          .eq('id', input.id)
          .select('*')
          .single();
        if (!error && data) {
          return { article: data as CmsArticle, source: 'supabase' };
        }
      } else {
        const { data, error } = await client
          .from('articles')
          .upsert([{ ...payload, created_at: now }], { onConflict: 'slug' })
          .select('*')
          .single();
        if (!error && data) {
          return { article: data as CmsArticle, source: 'supabase' };
        }
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const existingIdx = store.articles.findIndex(
    (a) => (input.id && a.id === input.id) || a.slug === slug
  );

  if (existingIdx >= 0) {
    store.articles[existingIdx] = {
      ...store.articles[existingIdx],
      ...payload,
    };
    writeLocalStore(store);
    return { article: store.articles[existingIdx], source: 'local' };
  }

  const created: CmsArticle = {
    id: input.id || `art-${Date.now()}`,
    ...payload,
    created_at: now,
  };
  store.articles.unshift(created);
  writeLocalStore(store);
  return { article: created, source: 'local' };
}

export async function deleteCmsArticle(idOrSlug: string): Promise<{
  deleted: boolean;
  source: 'supabase' | 'local';
}> {
  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
      const { error } = await client
        .from('articles')
        .delete()
        .eq(isUuid ? 'id' : 'slug', idOrSlug);
      if (!error) {
        return { deleted: true, source: 'supabase' };
      }
    } catch {
      // Fallback
    }
  }

  const store = readLocalStore();
  const before = store.articles.length;
  store.articles = store.articles.filter((a) => a.id !== idOrSlug && a.slug !== idOrSlug);
  writeLocalStore(store);
  return { deleted: store.articles.length < before, source: 'local' };
}

// ------------------------------------------------------------------------------
// One-Click Seed Initial Verified US Data
// ------------------------------------------------------------------------------
export async function seedInitialVerifiedData(): Promise<{
  success: boolean;
  target: 'supabase' | 'local';
  counts: {
    banks: number;
    states: number;
    articles: number;
    settings: number;
  };
  message: string;
}> {
  const now = new Date().toISOString();
  const banks = INITIAL_VERIFIED_BANKS_DATA.map((b) => ({ ...b, updated_at: now }));
  const states = INITIAL_VERIFIED_STATES_DATA.map((s) => ({ ...s, updated_at: now }));
  const articles = buildInitialCmsArticles();
  const defaultSettings = buildDefaultSettingsRecords();

  // Always update local store
  const store = readLocalStore();
  store.banks = banks;
  store.states = states;
  store.articles = articles;
  store.settings = { ...defaultSettings, ...store.settings };
  store.seeded = true;
  writeLocalStore(store);

  const client = getDynamicSupabaseClient(true);
  if (client) {
    try {
      // 1. Seed system_settings (non-empty defaults)
      const settingsToSeed = Object.values(defaultSettings).filter(
        (s) =>
          s.key !== 'NEXT_PUBLIC_SUPABASE_URL' &&
          s.key !== 'SUPABASE_SERVICE_ROLE_KEY' &&
          s.key !== 'NEXT_PUBLIC_SUPABASE_ANON_KEY'
      );
      await client.from('system_settings').upsert(settingsToSeed, { onConflict: 'key' });

      // 2. Seed bank_rates
      const dbBanks = banks.map((b) => ({
        slug: b.slug,
        bank_name: b.bank_name,
        brand_domain: b.brand_domain,
        logo_url: b.logo_url || null,
        initials: b.initials,
        account_name: b.account_name,
        account_type: b.account_type,
        apy: b.apy,
        min_deposit: b.min_deposit,
        monthly_fee: b.monthly_fee,
        term_months: b.cd_term_months,
        cd_term_months: b.cd_term_months,
        fdic_cert: b.fdic_cert,
        fdic_verified: b.fdic_verified,
        fdic_institution_name: b.fdic_institution_name,
        affiliate_url: b.affiliate_url,
        editorial_badge: b.editorial_badge,
        rating: b.rating,
        key_features: b.key_features,
        compounding_frequency: b.compounding_frequency,
        customer_support: b.customer_support,
        is_featured: b.is_featured,
        benchmark_spread: b.benchmark_spread,
        updated_at: now,
      }));
      const { error: bankErr } = await client
        .from('bank_rates')
        .upsert(dbBanks, { onConflict: 'slug' });

      // 3. Seed state_rates (50 US states)
      const { error: stateErr } = await client
        .from('state_rates')
        .upsert(states, { onConflict: 'state_code' });

      // 4. Seed articles
      const dbArticles = articles.map(({ id: _id, ...rest }) => rest);
      const { error: artErr } = await client
        .from('articles')
        .upsert(dbArticles, { onConflict: 'slug' });

      if (!bankErr && !stateErr && !artErr) {
        return {
          success: true,
          target: 'supabase',
          counts: {
            banks: dbBanks.length,
            states: states.length,
            articles: dbArticles.length,
            settings: settingsToSeed.length,
          },
          message: `Seeded ${dbBanks.length} banks, ${states.length} US states, ${dbArticles.length} guides, and compliance defaults into Supabase.`,
        };
      }

      const firstErr = bankErr?.message || stateErr?.message || artErr?.message;
      return {
        success: true,
        target: 'local',
        counts: {
          banks: banks.length,
          states: states.length,
          articles: articles.length,
          settings: settingsToSeed.length,
        },
        message: `Local store seeded. Supabase partial warning (${firstErr}) — ensure supabase/schema.sql has been executed.`,
      };
    } catch (err: any) {
      return {
        success: true,
        target: 'local',
        counts: {
          banks: banks.length,
          states: states.length,
          articles: articles.length,
          settings: Object.keys(defaultSettings).length,
        },
        message: `Local verified store seeded (Supabase error: ${err?.message}).`,
      };
    }
  }

  return {
    success: true,
    target: 'local',
    counts: {
      banks: banks.length,
      states: states.length,
      articles: articles.length,
      settings: Object.keys(defaultSettings).length,
    },
    message: `Seeded ${banks.length} verified banks, ${states.length} US states, and ${articles.length} guides into local CMS store (connect Supabase in Slot 1 for cloud persistence).`,
  };
}

// Keep BANK_OFFERS imported cleanly so unused warning doesn't arise if needed
export { BANK_OFFERS };
