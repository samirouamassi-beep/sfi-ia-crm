/** Cellule CSV ; un texte commençant par = + - @ est neutralisé pour qu'Excel n'y voie pas une formule. */
export function cellule(v: string | number): string {
  if (typeof v === "number") return String(v);
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** Séparateur « ; » et BOM : ouverture directe dans Excel en français. */
export const csv = (lignes: string[][]) => "\uFEFF" + lignes.map((l) => l.join(";")).join("\r\n") + "\r\n";
export const montantCsv = (c: number) => `${c < 0 ? "-" : ""}${Math.floor(Math.abs(c) / 100)},${String(Math.abs(c) % 100).padStart(2, "0")}`;
