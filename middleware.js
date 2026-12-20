import { NextResponse } from 'next/server';

export async function middleware(request) {

  const { pathname } = request.nextUrl;

  // 1. هودي صفحات ما منلمسن ابدا
  if (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/_next/') ||
    pathname.includes('.') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/terms-approval') ||
    pathname.startsWith('/closed') ||
    pathname.startsWith('/coming-soon')
  ) {
    return NextResponse.next();
  }

    // 2. حماية الأدمن
  if (pathname.startsWith('/admin')) {

        if (pathname.startsWith('/admin/login')) {
      const adminSession = request.cookies.get('admin_session');
      if (adminSession) {
        try {
          // جديد - نسأل /api/admin/me - مش نفك الكوكي
          const meRes = await fetch(`${request.nextUrl.origin}/api/admin/me`, {
            headers: { cookie: request.headers.get("cookie") || "" },
            cache: "no-store",
          });
          if (meRes.ok) {
            const data = await meRes.json();
            const role = data.role;
            if(role === 'Store Owner') return NextResponse.redirect(new URL('/store-owner', request.url));
            if(role === 'Driver') return NextResponse.redirect(new URL('/driver-owner', request.url));
            if(role === 'Taxi Driver') return NextResponse.redirect(new URL('/taxi-driver', request.url));
            if(role === 'Trader') return NextResponse.redirect(new URL('/trader-owner', request.url));
            if(role === 'Assistant Admin') return NextResponse.redirect(new URL('/admin/tower-dashboard', request.url));

            return NextResponse.redirect(new URL('/admin/dashboard', request.url));
          }
        } catch {}
      }
      return NextResponse.next();
    }

    // استثناء صفحة الموافقة تبع الأدمن عشان ما نعمل لووب
    if (pathname.startsWith('/admin/terms-approval')) {
      return NextResponse.next();
    }

        const adminSession = request.cookies.get('admin_session');

    if (!adminSession) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    // جديد - نسأل /api/admin/me مرة وحدة - و نستعمل role و AcceptedTerms منو
    let adminData = null;
    try {
      const meRes = await fetch(`${request.nextUrl.origin}/api/admin/me`, {
        headers: { cookie: request.headers.get("cookie") || "" },
        cache: "no-store",
      });
      if (!meRes.ok) {
        return NextResponse.redirect(new URL('/admin/login', request.url));
      }
      adminData = await meRes.json();
    } catch {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    // ✅ الفحص - بيمنع يفوت عالداشبورد اذا مش موافق - بس من /api/admin/me مش من الكوكي
    {
      const accepted = String(adminData?.AcceptedTerms || "FALSE").toUpperCase().trim();
      if (accepted !== "TRUE") {
        return NextResponse.redirect(new URL('/admin/terms-approval', request.url));
      }
    }
    // التاجر ما إلو شي بالأدمن - بيرجع عصفحتو
if (adminData?.role === 'Trader') {
  return NextResponse.redirect(new URL('/trader-owner', request.url));
}

    // جديد - Assistant بيروح بس على صفحتو - بس من adminData مش من الكوكي
    {
      const role = adminData?.role;
      if (role === 'Assistant Admin') {
        if (
          pathname.startsWith('/admin/tower-dashboard') ||
          pathname.startsWith('/admin/active-orders') ||
          pathname.startsWith('/admin/invite-codes') ||
          pathname.startsWith('/admin/tower/cash-pending') ||
          pathname.startsWith('/admin/express')
          
        ) {
          return NextResponse.next();
        }
        return NextResponse.redirect(new URL('/admin/tower-dashboard', request.url));
      }
    }

    if (pathname === '/admin' || pathname === '/admin/') {
      const role = adminData?.role;
      if(role === 'Store Owner') return NextResponse.redirect(new URL('/store-owner', request.url));
      if(role === 'Driver') return NextResponse.redirect(new URL('/driver-owner', request.url));
      if(role === 'Taxi Driver') return NextResponse.redirect(new URL('/taxi-driver', request.url));
      if(role === 'Trader') return NextResponse.redirect(new URL('/trader-owner', request.url));
      if(role === 'Assistant Admin') return NextResponse.redirect(new URL('/admin/tower-dashboard', request.url));

      return NextResponse.redirect(new URL('/admin/dashboard', request.url));
    }

    return NextResponse.next();
  }
  // 3. حماية السائق وصاحب المتجر والتاكسي
    if (pathname.startsWith('/driver-owner') || pathname.startsWith('/store-owner') || pathname.startsWith('/taxi-driver') || pathname.startsWith('/trader-owner')) {

    const adminSession = request.cookies.get('admin_session');

    if (!adminSession) {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    // ✅ نفس الفحص هون كمان - بس من /api/admin/me مش من الكوكي
    try {
      const meRes = await fetch(`${request.nextUrl.origin}/api/admin/me`, {
        headers: { cookie: request.headers.get("cookie") || "" },
        cache: "no-store",
      });
      if (!meRes.ok) {
        return NextResponse.redirect(new URL('/admin/login', request.url));
      }
      const data = await meRes.json();
      const accepted = String(data?.AcceptedTerms || "FALSE").toUpperCase().trim();
      if (accepted !== "TRUE") {
        return NextResponse.redirect(new URL('/admin/terms-approval', request.url));
      }
      // صفحة التاجر بس للتاجر - والتاجر بس عصفحتو
if (pathname.startsWith('/trader-owner') && data.role !== 'Trader') {
  return NextResponse.redirect(new URL('/admin/login', request.url));
}
if (data.role === 'Trader' && !pathname.startsWith('/trader-owner')) {
  return NextResponse.redirect(new URL('/trader-owner', request.url));
}
    } catch {
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }

    return NextResponse.next();
  }

  // 4. صفحة الحداد - اذا الموقع مقفل
  if (pathname !== '/closed') {

    try {

      const baseUrl = request.nextUrl.origin;

      const res = await fetch(`${baseUrl}/api/global-config`, {
        next: { revalidate: 10 },
        headers: { 'x-middleware': '1' }
      });

      if (res.ok) {

        const cfg = await res.json();

        if ((cfg?.isLocked === true || cfg?.emergency_lock?.value === 'TRUE')) {
          return NextResponse.redirect(new URL('/closed', request.url));
        }
      }

    } catch {}
  }

  // 5. صفحة الرئيسية /
  if (pathname === '/') {

    const session = request.cookies.get('session');
    const isGuest = request.cookies.get('md_guest');

    // اذا عندو جلسة او زائر قديم -> وديه عالشوب
    if (session || isGuest) {
      return NextResponse.redirect(new URL('/shop', request.url));
    }

    // اذا زائر جديد اول مرة -> سجلو بـ guestlogs
    try {

      const baseUrl = request.nextUrl.origin;

      // ننده الـ API اللي عملناه
      const guestRes = await fetch(`${baseUrl}/api/guest`, {
        method: 'POST',
        headers: {
          'x-forwarded-for': request.headers.get('x-forwarded-for') || '',
          'x-real-ip': request.headers.get('x-real-ip') || '',
          'user-agent': request.headers.get('user-agent') || ''
        }
      });

      // مناخد الرد ومنكمل على /
      const response = NextResponse.next();

      // مننسخ الكوكيز md_guest اللي رجعها الـ API
      const setCookie = guestRes.headers.get('set-cookie');

      if(setCookie) {
        response.headers.set('set-cookie', setCookie);
      }

      return response;

    } catch (e) {
      // حتى لو فشل التسجيل منكمل عالموقع عادي
      return NextResponse.next();
    }
  }

  // 6. الصفحات المحمية - سلة و بروفايل و طلبات
  const protectedRoutes = ['/cart', '/profile', '/orders', '/checkout', '/products'];

  const isProtected = protectedRoutes.some(r => pathname.startsWith(r));

  if (isProtected) {

    const session = request.cookies.get('session');
    const isGuest = request.cookies.get('md_guest');

    if (!session && !isGuest) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

           if (session) {
      // جديد - Middleware بيسأل /api/me عن AcceptedTerms من Supabase - مش من Cookie
      try {
        const meRes = await fetch(`${request.nextUrl.origin}/api/me`, {
          headers: {
            cookie: request.headers.get("cookie") || "",
          },
          cache: "no-store",
        });

        if (meRes.ok) {
          const meData = await meRes.json();
          const accepted = String(meData?.user?.AcceptedTerms || "FALSE").toUpperCase().trim();
          if (accepted !== "TRUE" && pathname !== "/terms-approval") {
            return NextResponse.redirect(new URL("/terms-approval", request.url));
          }
        }
      } catch {
        // اذا فشل الفحص منكمل عادي - و /api/me هو يلي بيقرر بعدين
      }
      return NextResponse.next();
    }
  }

  return NextResponse.next();
}

// هون منقلو وين يشتغل الميدلوير
export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)']
};
