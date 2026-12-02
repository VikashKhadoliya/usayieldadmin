import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminApiRequest } from '@/lib/admin-token';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Protect all /api/admin/* endpoints except /api/admin/auth
  if (pathname.startsWith('/api/admin') && !pathname.startsWith('/api/admin/auth')) {
    const authorized = await verifyAdminApiRequest(req);
    if (!authorized) {
      return NextResponse.json(
        { error: 'Unauthorized: Valid admin session or ADMIN_PASSWORD required' },
        { status: 401 }
      );
    }
  }

  const res = NextResponse.next();
  if (pathname.startsWith('/admin') || pathname.startsWith('/api/admin')) {
    res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    res.headers.set('Cache-Control', 'no-store');
  }
  return res;
}

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};
