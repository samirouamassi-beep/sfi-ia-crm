export function formatMontant(c: number, devise: string, decimales = 2): string {
  const n = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales }).format(c / 100);
  return `${n} ${devise === "EUR" ? "€" : devise}`;
}
export const formatTaux = (t: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(t)} %`;
export const formatQuantite = (q: number) => new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 }).format(q);
