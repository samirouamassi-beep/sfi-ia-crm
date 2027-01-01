import { infosPays } from "./listes";

export function montant(centimes: number, pays: string): string {
  const p = infosPays(pays);
  return new Intl.NumberFormat(p.locale, {
    style: "currency", currency: p.devise, minimumFractionDigits: centimes % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(centimes / 100);
}
/** « 4,50 » → 450. Null si la saisie n'est pas un montant. */
export function centimes(v: string): number | null {
  const t = v.replace(/\s/g, "").replace(",", ".");
  return /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null;
}
export const reduction = (initial: number, prix: number) => Math.round((1 - prix / initial) * 100);

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export const formatDistance = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1).replace(".", ",")} km`);
export function lirePosition(lat: unknown, lng: unknown) {
  if (typeof lat !== "string" || typeof lng !== "string" || !lat || !lng) return null;
  const p = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180 ? p : null;
}
