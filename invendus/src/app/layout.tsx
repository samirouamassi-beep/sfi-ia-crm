import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import Link from "next/link";
import { utilisateurCourant } from "@/lib/contexte";
import { MARQUE } from "@/lib/marque";
import { seDeconnecter } from "./actions";
import "./globals.css";

const police = Bricolage_Grotesque({ variable: "--font-texte", subsets: ["latin"] });

export const metadata: Metadata = { title: { default: MARQUE.nom, template: `%s · ${MARQUE.nom}` }, description: MARQUE.accroche };
export const viewport: Viewport = { themeColor: "#4a1d3f" };

const lien = "flex min-h-11 items-center whitespace-nowrap hover:underline underline-offset-4";

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await utilisateurCourant();
  return (
    <html lang="fr" className={`${police.variable} antialiased`}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-slate-900">
        <header className="bg-prune text-white">
          <nav className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 px-4 py-1 text-sm font-medium">
            <Link href="/" className="mr-auto flex min-h-11 items-center text-lg font-bold text-abricot">{MARQUE.nom}</Link>
            {u ? (
              <>
                <Link href="/reservations" className={lien}>Mes paniers</Link>
                {u.commerce && <Link href="/commerce" className={lien}>Mon commerce</Link>}
                {u.admin && <Link href="/admin" className={lien}>Admin</Link>}
                <Link href="/compte" className={lien}>Compte</Link>
                <form action={seDeconnecter}><button className={lien}>Déconnexion</button></form>
              </>
            ) : (
              <Link href="/connexion" className={lien}>Connexion</Link>
            )}
          </nav>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">{children}</main>
        <footer className="border-t border-slate-200">
          <div className="mx-auto flex max-w-5xl flex-wrap justify-between gap-2 px-4 py-4 text-sm text-slate-600">
            <span>Paiement directement au commerce, au moment du retrait.</span>
            {!u?.commerce && <Link href="/commerce/profil" className="font-medium text-prune underline underline-offset-2">Vous êtes commerçant ?</Link>}
          </div>
        </footer>
      </body>
    </html>
  );
}
