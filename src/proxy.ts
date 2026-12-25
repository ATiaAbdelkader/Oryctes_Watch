import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isPublicPath } from "@/lib/permissions";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isBackendConfigured } from "@/lib/supabase/config";

/**
 * Next 16 proxy (the renamed middleware convention).
 *
 * Demo mode (no Supabase env vars): pass everything through — the app must
 * keep building and running on Vercel before the backend is activated.
 *
 * Backend mode: refresh the Supabase session cookie on every request and
 * protect farm-level modules. Public visitors keep the dashboard
 * (aggregates), map (borders + literature) and literature evidence.
 * Row Level Security in Postgres is the real enforcement; this redirect is
 * only the front door.
 */
export async function proxy(request: NextRequest) {
  if (!isBackendConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options));
      },
    },
  });

  // Validates the session with the Auth server and refreshes cookies.
  const { data: { user } } = await supabase.auth.getUser();
  const { pathname } = request.nextUrl;

  if (!user && !isPublicPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|geo/).*)"],
};
