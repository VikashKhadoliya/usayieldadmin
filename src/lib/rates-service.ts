import type { FdicVerificationResult } from '@/lib/cms-types';
import {
  getAllBanks,
  getAllStateRates,
  getEffectiveSetting,
  saveSettingsBatch,
  updateBankRate,
} from '@/lib/cms-store';
import {
  convertLiveBankToOffer,
  DEFAULT_MACRO_RATES,
  INITIAL_VERIFIED_BANKS,
  INITIAL_VERIFIED_STATES,
  LiveBankRate,
  LiveStateRate,
  MacroRates,
} from '@/lib/rates-shared';

export type { LiveBankRate, LiveStateRate, MacroRates };
export {
  INITIAL_VERIFIED_BANKS,
  INITIAL_VERIFIED_STATES,
  DEFAULT_MACRO_RATES,
  convertLiveBankToOffer,
};

export interface LiveRatesPayload {
  macro: MacroRates;
  banks: LiveBankRate[];
  states: LiveStateRate[];
  updatedAt: string;
}

/**
 * Fetch live bank rates from Supabase (or verified CMS store fallback)
 */
export async function getLiveBankRates(): Promise<LiveBankRate[]> {
  return getAllBanks();
}

/**
 * Fetch live state rates from Supabase (or verified CMS store fallback)
 */
export async function getLiveStateRates(): Promise<LiveStateRate[]> {
  return getAllStateRates();
}

/**
 * Fetch live macro benchmarks from FRED API using key from system_settings or process.env
 */
export async function getLiveMacroRates(overrideApiKey?: string): Promise<MacroRates> {
  const storedKey = overrideApiKey?.trim() || (await getEffectiveSetting('FRED_API_KEY'));
  const apiKey =
    storedKey && storedKey !== 'your_fred_api_key_here' ? storedKey : '';

  if (!apiKey) {
    // Check if we have previously cached FRED numbers in system_settings
    const cachedFed = await getEffectiveSetting('LAST_FRED_FEDFUNDS');
    const cachedSav = await getEffectiveSetting('LAST_FRED_SNDR');
    const cachedCd = await getEffectiveSetting('LAST_FRED_CD12NRNJ');
    const cachedAt = await getEffectiveSetting('LAST_FRED_SYNCED_AT');

    return {
      fedFundsRate: cachedFed ? parseFloat(cachedFed) || DEFAULT_MACRO_RATES.fedFundsRate : DEFAULT_MACRO_RATES.fedFundsRate,
      nationalSavingsAvg: cachedSav ? parseFloat(cachedSav) || DEFAULT_MACRO_RATES.nationalSavingsAvg : DEFAULT_MACRO_RATES.nationalSavingsAvg,
      nationalCd12Avg: cachedCd ? parseFloat(cachedCd) || DEFAULT_MACRO_RATES.nationalCd12Avg : DEFAULT_MACRO_RATES.nationalCd12Avg,
      syncedAt: cachedAt || new Date().toISOString(),
      isLive: Boolean(cachedFed),
      source: cachedFed ? 'St. Louis Fed (Cached)' : 'Federal Reserve Official Benchmark',
    };
  }

  try {
    const base = 'https://api.stlouisfed.org/fred/series/observations';
    const [fedRes, savRes, cdRes] = await Promise.allSettled([
      fetch(
        `${base}?series_id=FEDFUNDS&api_key=${encodeURIComponent(apiKey)}&file_type=json&sort_order=desc&limit=1`,
        { cache: 'no-store' }
      ).then((r) => r.json()),
      fetch(
        `${base}?series_id=SNDR&api_key=${encodeURIComponent(apiKey)}&file_type=json&sort_order=desc&limit=1`,
        { cache: 'no-store' }
      ).then((r) => r.json()),
      fetch(
        `${base}?series_id=CD12NRNJ&api_key=${encodeURIComponent(apiKey)}&file_type=json&sort_order=desc&limit=1`,
        { cache: 'no-store' }
      ).then((r) => r.json()),
    ]);

    let fedFundsRate = DEFAULT_MACRO_RATES.fedFundsRate;
    let nationalSavingsAvg = DEFAULT_MACRO_RATES.nationalSavingsAvg;
    let nationalCd12Avg = DEFAULT_MACRO_RATES.nationalCd12Avg;
    let liveHits = 0;

    if (fedRes.status === 'fulfilled' && fedRes.value?.observations?.[0]?.value) {
      const val = parseFloat(fedRes.value.observations[0].value);
      if (!isNaN(val)) {
        fedFundsRate = val;
        liveHits++;
      }
    }

    if (savRes.status === 'fulfilled' && savRes.value?.observations?.[0]?.value) {
      const val = parseFloat(savRes.value.observations[0].value);
      if (!isNaN(val)) {
        nationalSavingsAvg = val;
        liveHits++;
      }
    }

    if (cdRes.status === 'fulfilled' && cdRes.value?.observations?.[0]?.value) {
      const val = parseFloat(cdRes.value.observations[0].value);
      if (!isNaN(val)) {
        nationalCd12Avg = val;
        liveHits++;
      }
    }

    const syncedAt = new Date().toISOString();

    if (liveHits > 0) {
      await saveSettingsBatch([
        { key: 'LAST_FRED_FEDFUNDS', value: String(fedFundsRate), category: 'sync', is_secret: false },
        { key: 'LAST_FRED_SNDR', value: String(nationalSavingsAvg), category: 'sync', is_secret: false },
        { key: 'LAST_FRED_CD12NRNJ', value: String(nationalCd12Avg), category: 'sync', is_secret: false },
        { key: 'LAST_FRED_SYNCED_AT', value: syncedAt, category: 'sync', is_secret: false },
      ]);
    }

    return {
      fedFundsRate,
      nationalSavingsAvg,
      nationalCd12Avg,
      syncedAt,
      isLive: liveHits > 0,
      source: liveHits > 0 ? 'St. Louis Fed (FRED API Live)' : 'Federal Reserve Baseline (FRED)',
    };
  } catch (err) {
    console.warn('[rates-service] FRED API fetch failed, returning baseline:', err);
    return DEFAULT_MACRO_RATES;
  }
}

/**
 * Verify all bank FDIC Certificate numbers against the Official US FDIC BankFind API
 */
export async function verifyAllBankFdicCerts(): Promise<{
  endpoint: string;
  results: FdicVerificationResult[];
  verifiedCount: number;
  failedCount: number;
}> {
  const endpointSetting = await getEffectiveSetting('FDIC_API_ENDPOINT');
  const endpoint = (endpointSetting || 'https://banks.data.fdic.gov/api/institutions').replace(/\/$/, '');
  const banks = await getLiveBankRates();

  const checks = await Promise.all(
    banks.map(async (bank): Promise<FdicVerificationResult> => {
      const cert = (bank.fdic_cert || '').replace(/[^0-9]/g, '');
      if (!cert) {
        return {
          bankId: bank.id,
          bankName: bank.bank_name,
          fdicCert: bank.fdic_cert || 'N/A',
          verified: false,
          error: 'Missing FDIC Certificate number',
        };
      }

      try {
        const apiUrl = `${endpoint}?filters=CERT:${cert}&fields=NAME,CERT,ACTIVE,CITY,STALP&limit=1`;
        const res = await fetch(apiUrl, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });

        if (!res.ok) {
          return {
            bankId: bank.id,
            bankName: bank.bank_name,
            fdicCert: cert,
            verified: false,
            error: `FDIC API HTTP ${res.status}`,
          };
        }

        const json = await res.json();
        const record = json?.data?.[0]?.data;
        if (!record) {
          return {
            bankId: bank.id,
            bankName: bank.bank_name,
            fdicCert: cert,
            verified: false,
            error: `Certificate #${cert} not found in FDIC registry`,
          };
        }

        const isActive = Number(record.ACTIVE) === 1 || record.ACTIVE === true;
        const institutionName = String(record.NAME || bank.bank_name);

        await updateBankRate(bank.id, {
          fdic_verified: isActive,
          fdic_verified_at: new Date().toISOString(),
          fdic_institution_name: institutionName,
        });

        return {
          bankId: bank.id,
          bankName: bank.bank_name,
          fdicCert: cert,
          verified: isActive,
          active: isActive,
          institutionName,
          city: record.CITY,
          state: record.STALP,
        };
      } catch (err: any) {
        return {
          bankId: bank.id,
          bankName: bank.bank_name,
          fdicCert: cert,
          verified: false,
          error: err?.message || 'FDIC lookup failed',
        };
      }
    })
  );

  return {
    endpoint,
    results: checks,
    verifiedCount: checks.filter((c) => c.verified).length,
    failedCount: checks.filter((c) => !c.verified).length,
  };
}

/**
 * Optional Custom Rate Feed / Affiliate JSON Feed Sync
 */
export async function syncCustomRateFeed(
  overrideUrl?: string,
  overrideApiKey?: string
): Promise<{
  configured: boolean;
  updatedCount: number;
  message: string;
}> {
  const feedUrl = overrideUrl?.trim() || (await getEffectiveSetting('CUSTOM_RATES_API_URL'));
  if (!feedUrl) {
    return {
      configured: false,
      updatedCount: 0,
      message: 'No external rate feed URL configured.',
    };
  }

  const apiKey = overrideApiKey?.trim() || (await getEffectiveSetting('AFFILIATE_API_KEY'));
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (apiKey) {
      headers['Authorization'] = `Bearer ${apiKey}`;
      headers['x-api-key'] = apiKey;
    }

    const res = await fetch(feedUrl, { headers, cache: 'no-store' });
    if (!res.ok) {
      return {
        configured: true,
        updatedCount: 0,
        message: `Feed responded with HTTP ${res.status}`,
      };
    }

    const payload = await res.json();
    const items: any[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.banks)
      ? payload.banks
      : Array.isArray(payload?.rates)
      ? payload.rates
      : Array.isArray(payload?.data)
      ? payload.data
      : [];

    let updatedCount = 0;
    for (const item of items) {
      const slug = item.slug || item.id;
      const apy = parseFloat(item.apy);
      if (slug && !isNaN(apy) && apy >= 0 && apy <= 30) {
        const result = await updateBankRate(String(slug), {
          apy,
          ...(item.affiliate_url ? { affiliate_url: String(item.affiliate_url) } : {}),
        });
        if (result.bank) updatedCount++;
      }
    }

    return {
      configured: true,
      updatedCount,
      message: `Feed reachable (${items.length} records parsed, ${updatedCount} matching banks updated).`,
    };
  } catch (err: any) {
    return {
      configured: true,
      updatedCount: 0,
      message: err?.message || 'Failed to fetch custom rate feed.',
    };
  }
}


