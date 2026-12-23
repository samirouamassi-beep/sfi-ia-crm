import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { MARQUE } from "@/lib/marque";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: MARQUE.nom, template: `%s · ${MARQUE.nom}` },
  description: MARQUE.accroche,
  robots: { index: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${geist.variable} antialiased`}>
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900">{children}</body>
    </html>
  );
}
