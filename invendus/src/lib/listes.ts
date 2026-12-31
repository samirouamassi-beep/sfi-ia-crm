export const PAYS = {
  FR: { nom: "France", devise: "EUR", locale: "fr-FR", fuseau: "Europe/Paris", identifiant: "SIRET", indicatif: "+33" },
  MA: { nom: "Maroc", devise: "MAD", locale: "fr-MA", fuseau: "Africa/Casablanca", identifiant: "ICE", indicatif: "+212" },
} as const;
export type Pays = keyof typeof PAYS;
export const infosPays = (p: string) => PAYS[p as Pays] ?? PAYS.FR;

export const TYPES_COMMERCE = ["Boulangerie", "Pâtisserie", "Restaurant", "Traiteur", "Café", "Épicerie", "Hôtel"] as const;

export const STATUTS_COMMERCE: Record<string, string> = { EN_ATTENTE: "En attente", VALIDE: "Validé", SUSPENDU: "Suspendu" };
export const STATUTS_RESERVATION: Record<string, string> = {
  RESERVEE: "À récupérer",
  RECUPEREE: "Récupéré",
  ANNULEE: "Annulé",
  ABSENT: "Non récupéré",
};

/** Règles anti-abus. */
export const MAX_PAR_CLIENT = 3; // paniers d'une même offre
export const MAX_ABSENCES = 3; // au-delà, réservation bloquée…
export const PERIODE_ABSENCES_JOURS = 60; // …sur cette période glissante
