// Dates métier (émission, échéance...) : jours calendaires, représentés à minuit UTC.
import { PAYS_SOCIETE, type Pays } from "./listes";

export const JOUR_MS = 86_400_000;

/** Le jour courant dans le fuseau de la société (le serveur, lui, est en UTC). */
export function aujourdhuiPour(pays: string, maintenant = new Date()): Date {
  const fuseau = PAYS_SOCIETE[pays as Pays]?.fuseau ?? "UTC";
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit" }).format(maintenant);
  return jour(iso)!;
}
export function jour(iso: string | null | undefined): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso ? null : d;
}
export const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
export const ajouterJours = (d: Date, n: number) => new Date(d.getTime() + n * JOUR_MS);
export const ecartJours = (a: Date, b: Date) => Math.round((a.getTime() - b.getTime()) / JOUR_MS);
export function formatDate(d: Date | null | undefined): string {
  return d ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(d) : "–";
}
