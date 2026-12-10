import { NextRequest, NextResponse } from 'next/server';
import { getIronSession } from 'iron-session';
import { cookies } from 'next/headers';
import { sessionOptions, adminSessionOptions, SessionData } from '@/lib/auth';
import { getMaintenance } from '@/lib/maintenance';

// While the store is closed for maintenance these stay open: the admin area (so the shop owner can switch it off),
// logging in, and the payment and order steps a customer may be in the middle of when it is switched on.
const OPEN_DURING_MAINTENANCE = [
  '/admin',
  '/api/admin',
  '/api/auth/login',
  '/api/auth/me',
  '/api/payments/verify',
  '/api/payments/cancel',
  '/api/payments/webhook',
  '/api/cron',
  '/order-success',
  '/maintenance',
];
const isOpenDuringMaintenance = (pathname: string) =>
  OPEN_DURING_MAINTENANCE.some((p) => pathname === p || pathname.startsWith(p + '/'));

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Store closed for maintenance: show the maintenance page (and a 503 so search engines know it is temporary)
  if (!isOpenDuringMaintenance(pathname)) {
    const maintenance = await getMaintenance();
    if (maintenance.enabled) {
      // The shop owner, when logged in to admin, can still browse the store to check things
      const adminSession = await getIronSession<SessionData>(await cookies(), adminSessionOptions);
      if (!(adminSession.isLoggedIn && adminSession.role === 'ADMIN')) {
        const headers = { 'Retry-After': '3600', 'Cache-Control': 'no-store' };
        if (pathname.startsWith('/api/')) {
          return NextResponse.json(
            { error: 'The store is closed for a short maintenance break. Please try again soon.', maintenance: true },
            { status: 503, headers }
          );
        }
        const res = NextResponse.rewrite(new URL('/maintenance', request.url), { status: 503 });
        Object.entries(headers).forEach(([k, v]) => res.headers.set(k, v));
        return res;
      }
    }
  }

  // Protect /account/* routes
  if (pathname.startsWith('/account')) {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, sessionOptions);

    if (!session.isLoggedIn) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('redirect', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Protect /admin/* routes (except /admin/login)
  if (pathname.startsWith('/admin') && pathname !== '/admin/login') {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
  }

  // Protect /api/admin/* routes (except login)
  if (
    pathname.startsWith('/api/admin') &&
    !pathname.startsWith('/api/auth/login') &&
    !pathname.startsWith('/api/admin/login')
  ) {
    const cookieStore = await cookies();
    const session = await getIronSession<SessionData>(cookieStore, adminSessionOptions);

    if (!session.isLoggedIn || session.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Always checked: login-protected areas
    '/account/:path*',
    '/admin/:path*',
    '/api/admin/:path*',
    // Maintenance mode needs a check only when someone opens a page (a full page load). The small data requests a page
    // makes, the pre-loading of links and moving between pages inside the site skip it, so a visit costs one check, not
    // a dozen. The few requests that start an order or a payment are checked too, so nothing can be bought while closed.
    {
      source: '/((?!_next/|api/|favicon.ico|.*\\..*).*)',
      has: [{ type: 'header', key: 'accept', value: '.*text/html.*' }],
    },
    '/api/orders',
    '/api/payments/create-order',
    '/api/vault/delivery',
    '/api/auth/checkout/:path*',
    '/api/cart/validate',
  ],
};
