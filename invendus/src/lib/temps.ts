// Les commerçants saisissent des heures locales ; la base stocke des instants.
import { infosPays } from "./listes";

const JOUR_MS = 86_400_000;
const DUREE_MAX_MS = 6 * 3600_000;

export const maintenant = () => new Date();

function decalage(instant: number, fuseau: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: fuseau, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(instant).map((x) => [x.type, Number(x.value)])
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(instant / 1000) * 1000;
}

/** Instant correspondant à une date et une heure lues sur une horloge du fuseau. */
function instantLocal(jour: string, heure: string, fuseau: string): Date {
  const naif = Date.parse(`${jour}T${heure}:00Z`);
  // Second passage : le décalage peut différer autour d'un changement d'heure.
  const essai = naif - decalage(naif, fuseau);
  return new Date(naif - decalage(essai, fuseau));
}
const jourLocal = (d: Date, fuseau: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/**
 * Créneau de retrait du jour. Une fin antérieure au début signifie « après minuit » (restaurants).
 * Renvoie un message si le créneau n'est pas exploitable.
 */
export function creneauDuJour(debut: string, fin: string, pays: string, ref: Date): { debut: Date; fin: Date } | { erreur: string } {
  const { fuseau } = infosPays(pays);
  const auj = jourLocal(ref, fuseau);
  const d = instantLocal(auj, debut, fuseau);
  const demain = new Date(Date.parse(`${auj}T00:00:00Z`) + JOUR_MS).toISOString().slice(0, 10);
  const f = instantLocal(fin <= debut ? demain : auj, fin, fuseau);
  if (f.getTime() - d.getTime() > DUREE_MAX_MS) return { erreur: "Le créneau de retrait ne peut pas dépasser 6 heures. Vérifiez les heures saisies." };
  if (f <= ref) return { erreur: "L'heure de fin de retrait est déjà passée." };
  return { debut: d, fin: f };
}

export const heure = (d: Date, pays: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: infosPays(pays).fuseau, hour: "2-digit", minute: "2-digit" }).format(d);
export const dateCourte = (d: Date, pays: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: infosPays(pays).fuseau, weekday: "short", day: "numeric", month: "short" }).format(d);
export const creneau = (d: Date, f: Date, pays: string) => `${heure(d, pays)} – ${heure(f, pays)}`;

/** Premier instant du mois courant, dans le fuseau du commerce. */
export function debutDuMois(ref: Date, pays: string): Date {
  const { fuseau } = infosPays(pays);
  return instantLocal(`${jourLocal(ref, fuseau).slice(0, 8)}01`, "00:00", fuseau);
}
