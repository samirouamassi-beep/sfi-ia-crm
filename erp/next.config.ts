import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ne pas fixer turbopack.root ni outputFileTracingRoot sur ce dossier pour faire taire
  // l'avertissement « multiple lockfiles » : Vercel part de la racine du dépôt.
  // pdfkit lit ses polices standard (.afm) sur le disque : à charger tel quel, hors bundle.
  serverExternalPackages: ["pdfkit", "nodemailer"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
