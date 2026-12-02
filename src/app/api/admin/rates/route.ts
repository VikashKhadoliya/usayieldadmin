import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { verifyAdminApiRequest } from '@/lib/admin-token';
import {
  createBankRate,
  deleteBankRate,
  getAllBanks,
  resolveSupabaseCredentials,
  updateBankRate,
} from '@/lib/cms-store';

export const dynamic = 'force-dynamic';

function revalidateAllRatesPaths() {
  const paths = ['/', '/rates', '/states', '/savings-rates', '/cd-rates', '/calculator', '/api/rates/live'];
  for (const p of paths) {
    try {
      revalidatePath(p);
    } catch {
      // Ignore
    }
  }
}

export async function GET(req: NextRequest) {
  if (!(await verifyAdminApiRequest(req))) {
    return NextResponse.json(
      { error: 'Unauthorized: Valid admin session or ADMIN_PASSWORD required' },
      { status: 401 }
    );
  }

  const banks = await getAllBanks();
  const { configured } = resolveSupabaseCredentials();
  return NextResponse.json({
    success: true,
    source: configured ? 'supabase' : 'local',
    supabaseConnected: configured,
    count: banks.length,
    rates: banks,
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminApiRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (!body?.bank_name || body?.apy === undefined) {
      return NextResponse.json(
        { error: 'bank_name and apy are required' },
        { status: 400 }
      );
    }

    const result = await createBankRate(body);
    revalidateAllRatesPaths();
    return NextResponse.json({
      success: true,
      source: result.source,
      bank: result.bank,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to create bank' }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await verifyAdminApiRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const target = body.id || body.slug;
    if (!target || typeof target !== 'string') {
      return NextResponse.json(
        { error: 'Please provide a valid bank id or slug to update' },
        { status: 400 }
      );
    }

    if (body.apy !== undefined) {
      const parsedApy = parseFloat(body.apy);
      if (isNaN(parsedApy) || parsedApy < 0 || parsedApy > 30) {
        return NextResponse.json(
          { error: 'APY must be between 0.00 and 30.00' },
          { status: 400 }
        );
      }
    }

    const result = await updateBankRate(target, body);
    if (!result.bank) {
      return NextResponse.json({ error: result.error || 'Bank not found' }, { status: 404 });
    }

    revalidateAllRatesPaths();
    return NextResponse.json({
      success: true,
      source: result.source,
      updated: result.bank,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Invalid JSON request' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await verifyAdminApiRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const target = url.searchParams.get('id') || url.searchParams.get('slug');
  if (!target) {
    return NextResponse.json({ error: 'Missing id or slug query parameter' }, { status: 400 });
  }

  const result = await deleteBankRate(target);
  revalidateAllRatesPaths();
  return NextResponse.json({
    success: result.deleted,
    source: result.source,
  });
}
