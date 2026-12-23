import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Le dépôt contient plusieurs applications, chacune avec son package-lock.json.
  turbopack: { root: __dirname },
  outputFileTracingRoot: __dirname,
  // pdfkit lit ses polices standard (.afm) sur le disque : à charger tel quel, hors bundle.
  serverExternalPackages: ["pdfkit"],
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
