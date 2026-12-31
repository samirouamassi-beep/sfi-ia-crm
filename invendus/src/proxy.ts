import { NextResponse } from "next/server";

// À conserver même s'il ne filtre rien : sans ce fichier, Next prend celui du CRM, à la racine du
// dépôt. Les accès sont vérifiés dans chaque page, action et route.
export default function proxy() {
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|icon.svg).*)"] };
