import { NextResponse } from 'next/server';
import {
  getLiveMacroRates,
  getLiveBankRates,
  getLiveStateRates,
} from '@/lib/rates-service';
import { getComplianceSettings } from '@/lib/cms-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [macro, banks, states, compliance] = await Promise.all([
      getLiveMacroRates(),
      getLiveBankRates(),
      getLiveStateRates(),
      getComplianceSettings(),
    ]);

    const latestBankUpdate = banks.reduce((latest, b) => {
      const bDate = new Date(b.updated_at).getTime();
      return bDate > latest ? bDate : latest;
    }, 0);

    const formattedUpdatedAt =
      latestBankUpdate > 0 ? new Date(latestBankUpdate).toISOString() : new Date().toISOString();

    return NextResponse.json(
      {
        success: true,
        macro,
        banks,
        states,
        compliance,
        updatedAt: formattedUpdatedAt,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    );
  } catch (error: any) {
    console.error('[/api/rates/live] Error fetching live rates:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Failed to fetch live rates',
      },
      { status: 500 }
    );
  }
}
