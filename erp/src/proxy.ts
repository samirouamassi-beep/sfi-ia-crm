import { NextResponse, type NextRequest } from "next/server";

// Simple aiguillage : sans cookie, direction la connexion. La session est réellement vérifiée
// en base par contexte(), dans chaque page, action et route.
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const publique = /^\/(connexion|inscription|invitation|mot-de-passe-oublie|reinitialisation)(\/|$)/.test(pathname);
  if (!publique && !request.cookies.has("erp_session")) return NextResponse.redirect(new URL("/connexion", request.url));
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"] };
