// Rôles et permissions. Toute action serveur passe par verifierDroit (voir contexte.ts).

export const ROLES = ["Administrateur", "Commercial", "Comptable", "Lecture"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "lire"
  | "tiers" // clients et articles
  | "ventes" // devis et commandes
  | "factures" // factures, avoirs, règlements, relances
  | "export"
  | "parametres"; // société, utilisateurs

const MATRICE: Record<Role, Permission[]> = {
  Administrateur: ["lire", "tiers", "ventes", "factures", "export", "parametres"],
  Commercial: ["lire", "tiers", "ventes"],
  Comptable: ["lire", "tiers", "factures", "export"],
  Lecture: ["lire"],
};
export const DESCRIPTION_ROLES: Record<Role, string> = {
  Administrateur: "tous les droits, dont les réglages et les utilisateurs",
  Commercial: "clients, articles, devis et commandes ; consulte les factures",
  Comptable: "clients, articles, factures, avoirs, règlements, relances et exports",
  Lecture: "consultation seule",
};

export function peut(role: string, permission: Permission): boolean {
  return (MATRICE[role as Role] ?? []).includes(permission);
}
export function permissionDocument(type: string): Permission {
  return type === "FACTURE" || type === "AVOIR" ? "factures" : "ventes";
}

/** Erreur destinée à être affichée telle quelle à l'utilisateur. */
export class ErreurMetier extends Error {}

export function verifierDroit(ctx: { role: string }, permission: Permission) {
  if (!peut(ctx.role, permission)) throw new ErreurMetier("Votre rôle ne permet pas cette action.");
}
