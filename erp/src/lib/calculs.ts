// Montants : toujours en centimes entiers côté application, Decimal(14,2) en base.

type Decimalisable = number | string | { toString(): string };

/** Decimal ou texte « 12.34 » → entier à l'échelle donnée, sans passer par un flottant. */
export function entier(v: Decimalisable, decimales: number): number {
  const m = /^(-?)(\d*)(?:\.(\d*))?$/.exec(String(v).trim());
  if (!m) throw new Error(`Nombre invalide : ${v}`);
  const f = (m[3] ?? "").padEnd(decimales + 1, "0");
  let n = BigInt((m[2] || "0") + f.slice(0, decimales));
  if (f[decimales] >= "5") n += BigInt(1);
  const r = Number(n);
  return m[1] && r !== 0 ? -r : r;
}
export const centimes = (v: Decimalisable) => entier(v, 2);
/** Centimes → texte décimal pour la base. */
export function enDecimal(c: number): string {
  const a = Math.abs(c);
  return `${c < 0 ? "-" : ""}${Math.floor(a / 100)}.${String(a % 100).padStart(2, "0")}`;
}

/** Division entière arrondie au plus proche, la moitié s'éloignant de zéro. */
function diviser(n: bigint, d: bigint): number {
  const neg = n < BigInt(0);
  const a = neg ? -n : n;
  const q = (a * BigInt(2) + d) / (d * BigInt(2));
  return q === BigInt(0) ? 0 : Number(neg ? -q : q);
}

export type LigneCalcul = {
  quantite: Decimalisable;
  prixHt: Decimalisable;
  remise: Decimalisable;
  tauxTva: Decimalisable;
};

export function totalLigne(l: LigneCalcul): number {
  const brut =
    BigInt(entier(l.quantite, 3)) * BigInt(centimes(l.prixHt)) * BigInt(10000 - entier(l.remise, 2));
  return diviser(brut, BigInt(10_000_000));
}

export type VentilationTva = { taux: number; base: number; tva: number };
export type Totaux = { lignes: number[]; ventilation: VentilationTva[]; ht: number; tva: number; ttc: number };

/** Chaque ligne est arrondie, puis la TVA est calculée par taux sur la somme des lignes. */
export function calculerTotaux(lignes: LigneCalcul[]): Totaux {
  const totaux = lignes.map(totalLigne);
  const bases = new Map<number, number>();
  lignes.forEach((l, i) => {
    const t = entier(l.tauxTva, 2);
    bases.set(t, (bases.get(t) ?? 0) + totaux[i]);
  });
  const ventilation = [...bases.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([t, base]) => ({ taux: t / 100, base, tva: diviser(BigInt(base) * BigInt(t), BigInt(10000)) }));
  const ht = ventilation.reduce((s, v) => s + v.base, 0);
  const tva = ventilation.reduce((s, v) => s + v.tva, 0);
  return { lignes: totaux, ventilation, ht, tva, ttc: ht + tva };
}

/** Part en % (2 décimales au plus) d'un montant en centimes. */
export function part(c: number, pourcentage: number): number {
  return diviser(BigInt(c) * BigInt(entier(pourcentage, 2)), BigInt(10000));
}

export type StatutFacture = "Brouillon" | "Payée" | "À rembourser" | "En retard" | "Partielle" | "À payer";
export function statutFacture(
  f: { statut: string; solde: number; totalTtc: number; dateEcheance: Date | null },
  aujourdhui: Date
): StatutFacture {
  if (f.statut === "Brouillon") return "Brouillon";
  if (f.solde < 0) return "À rembourser";
  if (f.solde === 0) return "Payée";
  if (f.dateEcheance && f.dateEcheance < aujourdhui) return "En retard";
  return f.solde < f.totalTtc ? "Partielle" : "À payer";
}
