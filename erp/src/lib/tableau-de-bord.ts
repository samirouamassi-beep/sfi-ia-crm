import type { Base } from "./db";
import { centimes } from "./calculs";

/** Chiffre d'affaires HT par mois (factures − avoirs) sur 12 mois glissants, mois courant compris. */
export async function caMensuel(base: Base, societeId: string, aujourdhui: Date) {
  const debut = new Date(Date.UTC(aujourdhui.getUTCFullYear(), aujourdhui.getUTCMonth() - 11, 1));
  // SQL brut : societeId doit être passé explicitement (cf. basePour).
  const r = await base.$queryRaw<{ mois: string; ht: { toString(): string } }[]>`
    SELECT to_char("dateEmission", 'YYYY-MM') AS mois, SUM(CASE WHEN type = 'AVOIR' THEN -"totalHt" ELSE "totalHt" END) AS ht
    FROM "Document"
    WHERE "societeId" = ${societeId} AND type IN ('FACTURE', 'AVOIR') AND numero IS NOT NULL AND "dateEmission" >= ${debut}
    GROUP BY 1`;
  const parMois = new Map(r.map((x) => [x.mois, centimes(x.ht)]));
  return Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(debut.getUTCFullYear(), debut.getUTCMonth() + i, 1));
    return { mois: d, ht: parMois.get(d.toISOString().slice(0, 7)) ?? 0 };
  });
}
