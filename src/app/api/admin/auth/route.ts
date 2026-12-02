import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  isAdminAuthConfigured,
  isAdminAuthenticated,
  isUsingDevDefaultPassword,
  verifyPasswordInput,
} from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const authenticated = await isAdminAuthenticated();
  return NextResponse.json({
    authenticated,
    configured: isAdminAuthConfigured(),
    devDefaultMode: isUsingDevDefaultPassword(),
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthConfigured()) {
    return NextResponse.json(
      { error: 'ADMIN_PASSWORD environment variable is not configured on the server.' },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!password || !verifyPasswordInput(password)) {
      return NextResponse.json(
        { error: 'Invalid admin password. Please try again.' },
        { status: 401 }
      );
    }

    const token = await createAdminSessionToken();
    const res = NextResponse.json({
      success: true,
      message: 'Authenticated successfully.',
    });

    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return res;
}
