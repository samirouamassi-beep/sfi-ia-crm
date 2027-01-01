// Cœur métier : publication, réservation, retrait. Chaque fonction vérifie elle-même les droits.
import { randomInt } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db";
import { ErreurMetier, lire } from "./erreurs";
import { centimes, distanceKm } from "./format";
import { MAX_ABSENCES, MAX_PAR_CLIENT, PERIODE_ABSENCES_JOURS } from "./listes";
import { creneauDuJour, debutDuMois, maintenant } from "./temps";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans I, L, O, 0, 1
const nouveauCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const prix = (message: string) => z.string().transform(centimes).refine((v): v is number => v !== null && v > 0, message);
const heureSaisie = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Indiquez les heures de retrait.");
const facultatif = z.string().trim().max(500, "Texte trop long (500 caractères maximum).").optional().transform((v) => v || null);
const schemaPanier = z.object({
  titre: z.string().trim().min(1, "Donnez un titre au panier.").max(80, "Titre trop long (80 caractères maximum)."),
  description: facultatif,
  allergenes: facultatif,
  prixInitial: prix("Indiquez la valeur habituelle du panier."),
  prix: prix("Indiquez le prix de vente."),
  quantite: z.coerce.number("Indiquez une quantité.").int("La quantité doit être un nombre entier.").min(1, "Au moins un panier.").max(100, "100 paniers maximum."),
  debut: heureSaisie,
  fin: heureSaisie,
});

export async function publierPanier(utilisateurId: string, saisie: unknown, ref = maintenant()) {
  const commerce = await prisma.commerce.findUnique({ where: { proprietaireId: utilisateurId } });
  if (!commerce) throw new ErreurMetier("Enregistrez d'abord votre commerce.");
  if (commerce.statut !== "VALIDE") throw new ErreurMetier("Votre commerce doit être validé avant de publier.");
  const { debut, fin, ...v } = lire(schemaPanier, saisie);
  if (v.prix >= v.prixInitial) throw new ErreurMetier("Le prix de vente doit être inférieur à la valeur habituelle.");
  const c = creneauDuJour(debut, fin, commerce.pays, ref);
  if ("erreur" in c) throw new ErreurMetier(c.erreur);
  return prisma.panier.create({ data: { ...v, commerceId: commerce.id, restant: v.quantite, retraitDebut: c.debut, retraitFin: c.fin } });
}

/** Arrête la vente ; les réservations déjà prises restent à honorer. */
export async function retirerPanier(utilisateurId: string, id: string) {
  const r = await prisma.panier.updateMany({ where: { id, commerce: { proprietaireId: utilisateurId } }, data: { statut: "RETIRE" } });
  if (!r.count) throw new ErreurMetier("Panier introuvable.");
}

const enVente = (ref: Date) => ({ statut: "PUBLIE", retraitFin: { gt: ref }, commerce: { statut: "VALIDE" } });

export async function reserver(clientId: string, panierId: string, saisieQuantite: unknown, ref = maintenant()) {
  const quantite = Number(saisieQuantite);
  if (!Number.isInteger(quantite) || quantite < 1 || quantite > MAX_PAR_CLIENT) throw new ErreurMetier(`Choisissez entre 1 et ${MAX_PAR_CLIENT} paniers.`);
  const absences = await prisma.reservation.count({
    where: { clientId, statut: "ABSENT", createdAt: { gt: new Date(ref.getTime() - PERIODE_ABSENCES_JOURS * 86_400_000) } },
  });
  if (absences >= MAX_ABSENCES) throw new ErreurMetier("Réservation suspendue : plusieurs paniers n'ont pas été récupérés récemment.");

  return prisma.$transaction(async (tx) => {
    // Décrément conditionnel : il verrouille la ligne, donc deux clients ne prennent pas le dernier
    // panier, et la limite par client ci-dessous est comptée sans concurrence.
    const pris = await tx.panier.updateMany({ where: { id: panierId, ...enVente(ref), restant: { gte: quantite } }, data: { restant: { decrement: quantite } } });
    if (!pris.count) throw new ErreurMetier("Trop tard : il ne reste plus assez de paniers.");
    const deja = await tx.reservation.aggregate({ where: { clientId, panierId, statut: { not: "ANNULEE" } }, _sum: { quantite: true } });
    if ((deja._sum.quantite ?? 0) + quantite > MAX_PAR_CLIENT) throw new ErreurMetier(`Limite de ${MAX_PAR_CLIENT} paniers par personne pour cette offre.`);
    const p = await tx.panier.findUniqueOrThrow({ where: { id: panierId }, include: { commerce: { select: { proprietaireId: true } } } });
    if (p.commerce.proprietaireId === clientId) throw new ErreurMetier("Vous ne pouvez pas réserver vos propres paniers.");
    return tx.reservation.create({ data: { code: nouveauCode(), panierId, clientId, quantite, total: quantite * p.prix } });
  });
}

/** Annulation par le client (avant l'ouverture du retrait) ou par le commerçant (à tout moment). */
export async function annulerReservation(utilisateurId: string, id: string, ref = maintenant()) {
  const r = await prisma.reservation.findFirst({
    where: { id, OR: [{ clientId: utilisateurId }, { panier: { commerce: { proprietaireId: utilisateurId } } }] },
    include: { panier: true },
  });
  if (!r) throw new ErreurMetier("Réservation introuvable.");
  if (r.clientId === utilisateurId && r.panier.retraitDebut <= ref) throw new ErreurMetier("Le retrait a commencé : appelez le commerce pour annuler.");
  await prisma.$transaction(async (tx) => {
    const maj = await tx.reservation.updateMany({ where: { id, statut: "RESERVEE" }, data: { statut: "ANNULEE", clotureLe: ref } });
    if (!maj.count) throw new ErreurMetier("Cette réservation est déjà clôturée.");
    await tx.panier.update({ where: { id: r.panierId }, data: { restant: { increment: r.quantite } } });
  });
}

/** Clôture par le commerçant : panier remis, ou client absent une fois le créneau terminé. */
export async function cloturerReservation(utilisateurId: string, id: string, statut: "RECUPEREE" | "ABSENT", ref = maintenant()) {
  if (statut !== "RECUPEREE" && statut !== "ABSENT") throw new ErreurMetier("Statut inconnu.");
  const r = await prisma.reservation.findFirst({ where: { id, panier: { commerce: { proprietaireId: utilisateurId } } }, include: { panier: true } });
  if (!r) throw new ErreurMetier("Réservation introuvable.");
  if (statut === "ABSENT" && r.panier.retraitFin > ref) throw new ErreurMetier("Attendez la fin du créneau de retrait.");
  const maj = await prisma.reservation.updateMany({ where: { id, statut: "RESERVEE" }, data: { statut, clotureLe: ref } });
  if (!maj.count) throw new ErreurMetier("Cette réservation est déjà clôturée.");
}

// --- Lectures --------------------------------------------------------------------------------

const COMMERCE_PUBLIC = {
  select: { id: true, nom: true, type: true, pays: true, adresse: true, codePostal: true, ville: true, telephone: true, latitude: true, longitude: true },
} as const;

export type Filtres = { ville?: string; type?: string; position?: { lat: number; lng: number } | null };

export async function offresDuMoment({ ville, type, position }: Filtres, ref = maintenant()) {
  const paniers = await prisma.panier.findMany({
    where: { ...enVente(ref), restant: { gt: 0 }, commerce: { statut: "VALIDE", ville: ville || undefined, type: type || undefined } },
    include: { commerce: COMMERCE_PUBLIC },
    orderBy: { retraitFin: "asc" },
    take: 200,
  });
  const avec = paniers.map((p) => {
    const { latitude: lat, longitude: lng } = p.commerce;
    return { ...p, distance: position && lat !== null && lng !== null ? distanceKm(position, { lat, lng }) : null };
  });
  return position ? avec.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity)) : avec;
}
export async function villesActives(ref = maintenant()) {
  return prisma.commerce.findMany({
    where: { statut: "VALIDE", paniers: { some: { statut: "PUBLIE", retraitFin: { gt: ref }, restant: { gt: 0 } } } },
    distinct: ["pays", "ville"], select: { pays: true, ville: true }, orderBy: [{ pays: "asc" }, { ville: "asc" }],
  });
}
export const lirePanier = (id: string) => prisma.panier.findFirst({ where: { id, commerce: { statut: "VALIDE" } }, include: { commerce: COMMERCE_PUBLIC } });

export const reservationsClient = (clientId: string) =>
  prisma.reservation.findMany({ where: { clientId }, include: { panier: { include: { commerce: COMMERCE_PUBLIC } } }, orderBy: { createdAt: "desc" }, take: 50 });

export async function tableauCommerce(commerce: { id: string; pays: string }, ref = maintenant()) {
  const mois = debutDuMois(ref, commerce.pays);
  const [paniers, recuperes, absents] = await Promise.all([
    // Offres en cours, plus toute offre passée ayant encore des réservations à clôturer.
    prisma.panier.findMany({
      where: { commerceId: commerce.id, OR: [{ retraitFin: { gt: ref } }, { reservations: { some: { statut: "RESERVEE" } } }] },
      include: { reservations: { where: { statut: { not: "ANNULEE" } }, include: { client: { select: { nom: true, telephone: true } } }, orderBy: { createdAt: "asc" } } },
      orderBy: { retraitFin: "asc" },
    }),
    prisma.reservation.aggregate({ where: { panier: { commerceId: commerce.id }, statut: "RECUPEREE", clotureLe: { gte: mois } }, _sum: { quantite: true, total: true } }),
    prisma.reservation.aggregate({ where: { panier: { commerceId: commerce.id }, statut: "ABSENT", clotureLe: { gte: mois } }, _sum: { quantite: true } }),
  ]);
  return { paniers, sauves: recuperes._sum.quantite ?? 0, recettes: recuperes._sum.total ?? 0, absents: absents._sum.quantite ?? 0 };
}
export const dernierPanier = (commerceId: string) => prisma.panier.findFirst({ where: { commerceId }, orderBy: { createdAt: "desc" } });
