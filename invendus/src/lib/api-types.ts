// Contrat entre le serveur et l'application mobile, qui importe ces types. Aucun import ici.
// Montants, dates et créneaux arrivent déjà mis en forme : devise et fuseau ne se calculent qu'au serveur.

export type Fiche = {
  nom: string; type: string; pays: string; identifiant: string; adresse: string; codePostal: string; ville: string; telephone: string;
  latitude: string; longitude: string; statut: "EN_ATTENTE" | "VALIDE" | "SUSPENDU";
};
export type Moi = { nom: string; email: string; telephone: string; commerce: Fiche | null };
export type Offre = {
  id: string; titre: string; description: string | null; allergenes: string | null;
  prix: string; prixInitial: string; reduction: number; restant: number; maximum: number; disponible: boolean;
  jour: string; creneau: string; distance: string | null;
  commerce: { nom: string; type: string; ville: string; adresse: string; telephone: string; itineraire: string };
};
export type Offres = { offres: Offre[]; villes: string[]; types: string[] };
export type ReservationClient = { id: string; code: string; quantite: number; total: string; libelle: string; active: boolean; annulable: boolean; offre: Offre };
export type ReservationCommerce = { id: string; code: string; quantite: number; total: string; ouverte: boolean; libelle: string; client: { nom: string; telephone: string } };
export type PanierCommerce = {
  id: string; titre: string; prix: string; prixInitial: string; reduction: number; restant: number; quantite: number;
  jour: string; creneau: string; enVente: boolean; termine: boolean; reservations: ReservationCommerce[];
};
export type ModelePanier = { titre: string; prixInitial: string; prix: string; quantite: string; debut: string; fin: string; description: string; allergenes: string; devise: string };
export type Tableau = { sauves: number; recettes: string; absents: number; paniers: PanierCommerce[]; modele: ModelePanier };
export type Erreur = { erreur: string };
