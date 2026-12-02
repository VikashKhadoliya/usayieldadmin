import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import {
  getAllBanks,
  getAllStateRates,
  getDynamicSupabaseClient,
  saveSettingsBatch,
  updateBankRate,
  updateStateRateRecord,
} from '@/lib/cms-store';
import { getLiveMacroRates, syncCustomRateFeed } from '@/lib/rates-service';
import { verifyAdminApiRequest } from '@/lib/admin-token';

export const dynamic = 'force-dynamic';

async function executeSync(req: NextRequest) {
  const authHeader = req.headers.get('authorization');
  const cronSecretHeader = req.headers.get('x-cron-secret');
  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret');
  const configuredSecret = process.env.CRON_SECRET;

  const isAdminSession = await verifyAdminApiRequest(req);

  if (configuredSecret && !isAdminSession) {
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const providedSecret = bearerToken || cronSecretHeader || querySecret;

    if (providedSecret !== configuredSecret) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid CRON_SECRET token or admin session' },
        { status: 401 }
      );
    }
  } else if (!configuredSecret && !isAdminSession && process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'Unauthorized: Admin authentication required' },
      { status: 401 }
    );
  }

  const now = new Date().toISOString();

  // 1. Fetch Live US Macro Benchmarks from FRED (uses system_settings or env)
  const macro = await getLiveMacroRates();

  // 2. Sync optional external rate feed if configured
  const feedResult = await syncCustomRateFeed();

  // 3. Recalculate benchmark spreads & update timestamps across banks and states
  const banks = await getAllBanks();
  let bankRatesUpdated = 0;
  let topAvailableApy = 0;

  for (const bank of banks) {
    if (Number(bank.apy) > topAvailableApy) {
      topAvailableApy = Number(bank.apy);
    }
    const spread = parseFloat((Number(bank.apy) - macro.fedFundsRate).toFixed(2));
    const res = await updateBankRate(bank.id, {
      benchmark_spread: spread,
    });
    if (res.bank) bankRatesUpdated++;
  }

  const states = await getAllStateRates();
  let stateRatesUpdated = 0;
  const adminClient = getDynamicSupabaseClient(true);

  if (adminClient) {
    try {
      const { error } = await adminClient
        .from('state_rates')
        .update({
          updated_at: now,
          ...(topAvailableApy > 0 ? { top_available_apy: topAvailableApy } : {}),
        })
        .neq('state_code', '');
      if (!error) {
        stateRatesUpdated = states.length;
      }
    } catch {
      // Fallback handled below
    }
  }

  if (stateRatesUpdated === 0) {
    for (const st of states) {
      await updateStateRateRecord(st.state_code, {
        top_available_apy: topAvailableApy > 0 ? topAvailableApy : st.top_available_apy,
      });
      stateRatesUpdated++;
    }
  }

  // 4. Persist last sync audit metadata
  const formattedAuditDate = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  await saveSettingsBatch([
    {
      key: 'LAST_SYNC_TIMESTAMP',
      value: now,
      category: 'sync',
      is_secret: false,
      description: 'Timestamp of most recent real-time data synchronization',
    },
    {
      key: 'VERIFICATION_AUDIT_TIMESTAMP',
      value: `Audited Daily • Synced ${formattedAuditDate}`,
      category: 'compliance',
      is_secret: false,
    },
  ]);

  // 5. Trigger Next.js on-demand ISR revalidation
  const pathsToRevalidate = [
    '/',
    '/rates',
    '/states',
    '/savings-rates',
    '/cd-rates',
    '/calculator',
    '/learn',
    '/disclaimer',
    '/api/rates/live',
  ];
  const revalidatedPaths: string[] = [];
  for (const p of pathsToRevalidate) {
    try {
      revalidatePath(p);
      revalidatedPaths.push(p);
    } catch {
      // Ignore individual revalidation warnings
    }
  }

  return NextResponse.json({
    success: true,
    message: 'USAYield real-time rate synchronization completed successfully',
    timestamp: now,
    macroBenchmarks: macro,
    customFeed: feedResult,
    databaseStatus: {
      supabaseConnected: Boolean(adminClient),
      bankRatesUpdated,
      stateRatesUpdated,
    },
    revalidatedPaths,
  });
}

export async function GET(req: NextRequest) {
  return executeSync(req);
}

export async function POST(req: NextRequest) {
  return executeSync(req);
}
