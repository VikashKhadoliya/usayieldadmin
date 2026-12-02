export type SettingCategory = 'api' | 'analytics' | 'compliance' | 'sync' | 'general';

export interface SystemSettingRecord {
  key: string;
  value: string;
  category: SettingCategory;
  is_secret: boolean;
  description?: string;
  updated_at: string;
}

export interface ApiVaultField {
  key: string;
  label: string;
  maskedValue: string;
  hasValue: boolean;
  isSecret: boolean;
  source: 'supabase' | 'local' | 'env' | 'unset';
  updatedAt?: string;
}

export interface ComplianceSettings {
  ftcDisclosureShort: string;
  ftcDisclosureFull: string;
  verificationAuditTimestamp: string;
  footerLegalDisclaimer: string;
  updatedAt?: string;
}

export interface AnalyticsSettings {
  adsensePublisherId: string;
  gaMeasurementId: string;
}

export interface AdminBankRate {
  id: string;
  slug: string;
  bank_name: string;
  brand_domain?: string | null;
  logo_url?: string | null;
  initials?: string | null;
  account_name: string;
  account_type: 'HYSA' | 'CD';
  apy: number;
  min_deposit: number;
  monthly_fee: number;
  cd_term_months: number | null;
  fdic_cert: string;
  fdic_verified?: boolean;
  fdic_verified_at?: string | null;
  fdic_institution_name?: string | null;
  rating: number;
  affiliate_url: string;
  editorial_badge?: string | null;
  key_features?: string[];
  compounding_frequency?: 'Daily' | 'Monthly';
  customer_support?: string | null;
  is_featured: boolean;
  benchmark_spread?: number | null;
  updated_at: string;
}

export interface AdminStateRate {
  id?: string;
  state_code: string;
  state_name: string;
  slug: string;
  region: 'Northeast' | 'Midwest' | 'South' | 'West';
  state_tax_rate: number;
  local_avg_apy: number;
  top_available_apy: number;
  custom_badge?: string;
  custom_notes?: string;
  updated_at: string;
}

export type ArticleCategory =
  | 'Savings Guide'
  | 'Rate Strategy'
  | 'Safety & FDIC'
  | 'Fed News';

export type ArticleStatus = 'published' | 'draft';

export interface CmsArticle {
  id: string;
  slug: string;
  title: string;
  category: ArticleCategory | string;
  excerpt: string;
  content: string;
  read_time: number;
  meta_title: string;
  meta_description: string;
  author: string;
  author_role?: string;
  reviewed_by?: string;
  status: ArticleStatus;
  published_at: string;
  created_at: string;
  updated_at: string;
}

export interface FdicVerificationResult {
  bankId: string;
  bankName: string;
  fdicCert: string;
  verified: boolean;
  active?: boolean;
  institutionName?: string;
  city?: string;
  state?: string;
  error?: string;
}
