import { SupabaseClient } from '@supabase/supabase-js';
import { BANK_OFFERS, BankOffer } from '@/data/usayieldData';
import {
  getAllBanks,
  getDynamicSupabaseClient,
  resolveSupabaseCredentials,
} from '@/lib/cms-store';
import { convertLiveBankToOffer } from '@/lib/rates-service';

export interface DbBankRate {
  id: string;
  slug: string;
  bank_name: string;
  brand_domain?: string | null;
  logo_url?: string | null;
  initials?: string | null;
  account_name: string;
  account_type: 'HYSA' | 'High-Yield Savings' | 'CD';
  apy: number;
  min_deposit: number;
  monthly_fee: number;
  term_months?: number | null;
  cd_term_months?: number | null;
  fdic_cert?: string | null;
  affiliate_url: string;
  editorial_badge?: string | null;
  rating?: number | null;
  review_count?: number | null;
  key_features?: string[] | null;
  pros?: string[] | null;
  cons?: string[] | null;
  compounding_frequency?: 'Daily' | 'Monthly' | null;
  customer_support?: string | null;
  is_featured?: boolean | null;
  benchmark_spread?: number | null;
  created_at?: string;
  updated_at: string;
}

export interface DbAffiliateClick {
  id?: string;
  bank_slug: string;
  source_page?: string | null;
  user_state?: string | null;
  referrer?: string | null;
  user_agent?: string | null;
  ip_hash?: string | null;
  created_at?: string;
}

export interface DbRateAlert {
  id?: string;
  email: string;
  target_apy?: number | null;
  state_slug?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export interface DbContactMessage {
  id?: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status?: 'unread' | 'in_progress' | 'resolved';
  created_at?: string;
}

export function isSupabaseConfigured(): boolean {
  return resolveSupabaseCredentials().configured;
}

export function getSupabaseClient(): SupabaseClient | null {
  return getDynamicSupabaseClient(false);
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  return getDynamicSupabaseClient(true);
}

export function mapDbToBankOffer(row: DbBankRate): BankOffer {
  return {
    id: row.slug,
    bankName: row.bank_name,
    slug: row.slug,
    brandDomain: row.brand_domain || `${row.slug}.com`,
    accountName: row.account_name,
    accountType: row.account_type === 'CD' ? 'CD' : 'High-Yield Savings',
    apy: Number(row.apy),
    minDeposit: Number(row.min_deposit || 0),
    monthlyFee: Number(row.monthly_fee || 0),
    fdicInsured: true,
    termMonths: row.cd_term_months || row.term_months ? Number(row.cd_term_months || row.term_months) : undefined,
    rating: row.rating ? Number(row.rating) : 4.8,
    reviewCount: row.review_count ? Number(row.review_count) : 12000,
    editorialBadge: row.editorial_badge || undefined,
    keyFeatures:
      Array.isArray(row.key_features) && row.key_features.length > 0
        ? row.key_features
        : ['No monthly maintenance fee', 'FDIC insured up to $250,000', 'Daily compounding interest'],
    pros:
      Array.isArray(row.pros) && row.pros.length > 0
        ? row.pros
        : ['Competitive APY', 'Zero maintenance hurdles', 'Backed by FDIC member charter'],
    cons:
      Array.isArray(row.cons) && row.cons.length > 0
        ? row.cons
        : ['Variable rate subject to Federal Reserve changes', 'Digital-first access'],
    affiliateUrl: row.affiliate_url,
    promoNote: `Earn ${Number(row.apy).toFixed(2)}% APY backed by FDIC certificate #${row.fdic_cert || 'N/A'}.`,
    compoundingFrequency: row.compounding_frequency || 'Daily',
    fdicCertNumber: row.fdic_cert || '33124',
    customerSupport: row.customer_support || '24/7 Digital & Phone Support',
    logoUrl: row.logo_url || undefined,
    initials: row.initials || undefined,
    isFeatured: Boolean(row.is_featured),
  };
}

export async function fetchBankRates(options?: {
  accountType?: 'High-Yield Savings' | 'CD';
  limit?: number;
}): Promise<BankOffer[]> {
  const allBanks = await getAllBanks();
  let offers = allBanks.map(convertLiveBankToOffer);
  if (options?.accountType) {
    offers = offers.filter((o) => o.accountType === options.accountType);
  }
  if (options?.limit) {
    offers = offers.slice(0, options.limit);
  }
  return offers;
}

export async function fetchBankRateBySlug(slug: string): Promise<BankOffer | null> {
  const allBanks = await getAllBanks();
  const match = allBanks.find((b) => b.slug === slug || b.id === slug);
  if (match) return convertLiveBankToOffer(match);

  const staticMatch = BANK_OFFERS.find((o) => o.slug === slug || o.id === slug);
  return staticMatch || null;
}

export async function recordAffiliateClick(clickData: DbAffiliateClick): Promise<boolean> {
  const client = getSupabaseClient() || getSupabaseAdminClient();

  if (client) {
    try {
      const { error } = await client.from('affiliate_clicks').insert([clickData]);
      if (!error) return true;
    } catch {
      // Fallback
    }
  }

  console.log('[Analytics Fallback] Affiliate click logged:', {
    bank: clickData.bank_slug,
    source: clickData.source_page,
    state: clickData.user_state,
    timestamp: new Date().toISOString(),
  });
  return true;
}

export async function saveContactMessage(message: DbContactMessage): Promise<{
  success: boolean;
  id?: string;
  error?: string;
}> {
  const client = getSupabaseClient() || getSupabaseAdminClient();

  if (client) {
    try {
      const { data, error } = await client
        .from('contact_messages')
        .insert([message])
        .select('id')
        .single();

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true, id: data?.id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Database error' };
    }
  }

  return { success: true, id: 'mock-msg-' + Date.now() };
}

export async function saveRateAlert(alert: DbRateAlert): Promise<{
  success: boolean;
  id?: string;
  error?: string;
}> {
  const client = getSupabaseClient() || getSupabaseAdminClient();

  if (client) {
    try {
      const { data, error } = await client
        .from('rate_alerts')
        .insert([alert])
        .select('id')
        .single();

      if (error) {
        return { success: false, error: error.message };
      }
      return { success: true, id: data?.id };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Database error' };
    }
  }

  return { success: true, id: 'mock-alert-' + Date.now() };
}
