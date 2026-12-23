// Valeurs fixes et règles propres à chaque pays.

export type Pays = "MA" | "FR";
export const PAYS_SOCIETE: Record<Pays, { nom: string; devise: string; fuseau: string; delai: number; taux: number[] }> = {
  // Taux du CGI marocain après l'alignement 2024-2026 (10 % et 20 %).
  MA: { nom: "Maroc", devise: "MAD", fuseau: "Africa/Casablanca", delai: 60, taux: [20, 10, 0] },
  FR: { nom: "France", devise: "EUR", fuseau: "Europe/Paris", delai: 30, taux: [20, 10, 5.5, 2.1, 0] },
};
export const PAYS_CLIENT: Record<string, string> = { MA: "Maroc", FR: "France", AUTRE: "Autre pays" };

export const TYPES_CLIENT = ["Entreprise", "Administration", "Particulier"];
export const NATURES = ["Service", "Bien"];
export const UNITES = ["unité", "heure", "jour", "mois", "forfait", "kg", "m", "m²", "m³", "litre"];
export const MODES_REGLEMENT = ["Virement", "Chèque", "Effet / LCN", "Carte bancaire", "Espèces", "Prélèvement", "Retenue à la source"];

export type TypeDocument = "DEVIS" | "COMMANDE" | "FACTURE" | "AVOIR";
export const TYPES_DOCUMENT: Record<
  TypeDocument,
  { prefixe: string; nom: string; pluriel: string; segment: string; article: string }
> = {
  DEVIS: { prefixe: "DE", nom: "Devis", pluriel: "Devis", segment: "devis", article: "le devis" },
  COMMANDE: { prefixe: "BC", nom: "Commande", pluriel: "Commandes", segment: "commandes", article: "la commande" },
  FACTURE: { prefixe: "FA", nom: "Facture", pluriel: "Factures", segment: "factures", article: "la facture" },
  AVOIR: { prefixe: "AV", nom: "Avoir", pluriel: "Avoirs", segment: "avoirs", article: "l'avoir" },
};
export function typeDepuisSegment(segment: string): TypeDocument | null {
  const e = Object.entries(TYPES_DOCUMENT).find(([, v]) => v.segment === segment);
  return e ? (e[0] as TypeDocument) : null;
}

/** Statut donné à un document quand on le valide (attribution du numéro). */
export const STATUT_VALIDE: Record<TypeDocument, string> = {
  DEVIS: "Envoyé",
  COMMANDE: "Confirmée",
  FACTURE: "Validée",
  AVOIR: "Validé",
};
export const STATUTS: Record<TypeDocument, string[]> = {
  DEVIS: ["Brouillon", "Envoyé", "Accepté", "Refusé"],
  COMMANDE: ["Brouillon", "Confirmée", "Facturée", "Annulée"],
  FACTURE: ["Brouillon", "À payer", "En retard", "Payée"],
  AVOIR: ["Brouillon", "Validé"],
};
export const MENTION_FRANCHISE_FR = "TVA non applicable, art. 293 B du CGI";
export function tauxAutorises(s: { pays: string; regimeTva: string }): number[] {
  return s.regimeTva === "Franchise" ? [0] : PAYS_SOCIETE[s.pays as Pays].taux;
}
