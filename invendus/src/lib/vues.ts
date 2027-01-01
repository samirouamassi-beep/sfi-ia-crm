// Mise en forme des données pour l'application mobile (voir api-types.ts).
import type * as A from "./api-types";
import { formatDistance, montant, reduction } from "./format";
import { infosPays, MAX_PAR_CLIENT, STATUTS_RESERVATION } from "./listes";
import type { dernierPanier, lirePanier, reservationsClient, tableauCommerce } from "./paniers";
import { creneau, dateCourte, heure } from "./temps";
import type { lireSession } from "./comptes";

type Panier = NonNullable<Awaited<ReturnType<typeof lirePanier>>>;
type Utilisateur = NonNullable<Awaited<ReturnType<typeof lireSession>>>;
type Emplacement = Pick<Panier["commerce"], "nom" | "adresse" | "codePostal" | "ville" | "latitude" | "longitude">;

export const adresseComplete = (c: Emplacement) => [c.adresse, [c.codePostal, c.ville].filter(Boolean).join(" ")].join(", ");
export function lienItineraire(c: Emplacement) {
  const cible = c.latitude !== null && c.longitude !== null ? `${c.latitude},${c.longitude}` : `${c.nom}, ${adresseComplete(c)}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cible)}`;
}
export const estDisponible = (p: { statut: string; restant: number; retraitFin: Date }, ref: Date) => p.statut === "PUBLIE" && p.restant > 0 && p.retraitFin > ref;
/** Montant tel qu'il se saisit dans un formulaire : « 4,50 ». */
export const saisieMontant = (c?: number) => (c === undefined ? "" : (c / 100).toFixed(c % 100 ? 2 : 0).replace(".", ","));

export function vueMoi(u: Utilisateur): A.Moi {
  const c = u.commerce;
  return {
    nom: u.nom, email: u.email, telephone: u.telephone,
    commerce: c && {
      nom: c.nom, type: c.type, pays: c.pays, identifiant: c.identifiant, adresse: c.adresse, codePostal: c.codePostal ?? "", ville: c.ville, telephone: c.telephone,
      latitude: c.latitude?.toString() ?? "", longitude: c.longitude?.toString() ?? "", statut: c.statut as A.Fiche["statut"],
    },
  };
}
export function vueOffre(p: Panier & { distance?: number | null }, ref: Date): A.Offre {
  const c = p.commerce;
  return {
    id: p.id, titre: p.titre, description: p.description, allergenes: p.allergenes,
    prix: montant(p.prix, c.pays), prixInitial: montant(p.prixInitial, c.pays), reduction: reduction(p.prixInitial, p.prix),
    restant: p.restant, maximum: Math.min(MAX_PAR_CLIENT, p.restant), disponible: estDisponible(p, ref),
    jour: dateCourte(p.retraitDebut, c.pays), creneau: creneau(p.retraitDebut, p.retraitFin, c.pays),
    distance: p.distance == null ? null : formatDistance(p.distance),
    commerce: { nom: c.nom, type: c.type, ville: c.ville, adresse: adresseComplete(c), telephone: c.telephone, itineraire: lienItineraire(c) },
  };
}
export function vueReservation(r: Awaited<ReturnType<typeof reservationsClient>>[number], ref: Date): A.ReservationClient {
  const ouverte = r.statut === "RESERVEE";
  const active = ouverte && r.panier.retraitFin > ref;
  return {
    id: r.id, code: r.code, quantite: r.quantite, total: montant(r.total, r.panier.commerce.pays), active, annulable: active && r.panier.retraitDebut > ref,
    libelle: ouverte && !active ? "Créneau terminé" : STATUTS_RESERVATION[r.statut], offre: vueOffre(r.panier, ref),
  };
}
export function vueTableau(t: Awaited<ReturnType<typeof tableauCommerce>>, modele: Awaited<ReturnType<typeof dernierPanier>>, pays: string, ref: Date): A.Tableau {
  return {
    sauves: t.sauves, recettes: montant(t.recettes, pays), absents: t.absents,
    paniers: t.paniers.map((p) => ({
      id: p.id, titre: p.titre, prix: montant(p.prix, pays), prixInitial: montant(p.prixInitial, pays), reduction: reduction(p.prixInitial, p.prix),
      restant: p.restant, quantite: p.quantite, jour: dateCourte(p.retraitDebut, pays), creneau: creneau(p.retraitDebut, p.retraitFin, pays),
      enVente: estDisponible(p, ref), termine: p.retraitFin <= ref,
      reservations: p.reservations.map((r) => ({ id: r.id, code: r.code, quantite: r.quantite, total: montant(r.total, pays), ouverte: r.statut === "RESERVEE", libelle: STATUTS_RESERVATION[r.statut], client: r.client })),
    })),
    modele: {
      titre: modele?.titre ?? "Panier surprise", prixInitial: saisieMontant(modele?.prixInitial), prix: saisieMontant(modele?.prix), quantite: String(modele?.quantite ?? 3),
      debut: modele ? heure(modele.retraitDebut, pays) : "18:30", fin: modele ? heure(modele.retraitFin, pays) : "19:30",
      description: modele?.description ?? "", allergenes: modele?.allergenes ?? "", devise: infosPays(pays).devise === "MAD" ? "DH" : "€",
    },
  };
}
