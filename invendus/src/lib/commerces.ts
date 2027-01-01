import { z } from "zod";
import { telephone } from "./comptes";
import { prisma } from "./db";
import { ErreurMetier, lire } from "./erreurs";
import { identifiantValide, nettoyer } from "./identifiants";
import { STATUTS_COMMERCE, TYPES_COMMERCE } from "./listes";

const texte = (message: string, max: number) => z.string(message).trim().min(1, message).max(max);
const coordonnee = (max: number) =>
  z.string().optional().transform((v) => (v ? Number(v) : null)).refine((v) => v === null || Math.abs(v) <= max, "Position invalide.");
const schema = z.object({
  nom: texte("Indiquez le nom du commerce.", 120),
  type: z.enum(TYPES_COMMERCE, "Choisissez un type de commerce."),
  pays: z.enum(["FR", "MA"], "Choisissez un pays."),
  identifiant: z.string().transform(nettoyer),
  adresse: texte("Indiquez l'adresse.", 200),
  codePostal: z.string().trim().max(10).optional().transform((v) => v || null),
  ville: texte("Indiquez la ville.", 80).transform((v) => v.replace(/\s+/g, " ")),
  telephone,
  latitude: coordonnee(90),
  longitude: coordonnee(180),
});

/** Crée ou modifie le commerce de l'utilisateur. Changer d'identité impose une nouvelle validation. */
export async function enregistrerCommerce(utilisateurId: string, saisie: Record<string, unknown>) {
  const actuel = await prisma.commerce.findUnique({ where: { proprietaireId: utilisateurId } });
  // Le pays détermine la devise des paniers déjà publiés : il ne change plus.
  const v = lire(schema, actuel ? { ...saisie, pays: actuel.pays } : saisie);
  if (!identifiantValide(v.identifiant, v.pays))
    throw new ErreurMetier(v.pays === "MA" ? "ICE invalide : 15 chiffres attendus." : "SIRET invalide : vérifiez les 14 chiffres.");
  if (!actuel) return prisma.commerce.create({ data: { ...v, proprietaireId: utilisateurId } });
  const identiteModifiee = v.nom !== actuel.nom || v.identifiant !== actuel.identifiant;
  const statut = actuel.statut === "VALIDE" && identiteModifiee ? "EN_ATTENTE" : actuel.statut;
  return prisma.commerce.update({ where: { id: actuel.id }, data: { ...v, statut } });
}

export async function changerStatutCommerce(acteur: { admin: boolean }, id: string, statut: string) {
  if (!acteur.admin) throw new ErreurMetier("Action réservée à l'administrateur.");
  if (!(statut in STATUTS_COMMERCE)) throw new ErreurMetier("Statut inconnu.");
  await prisma.commerce.update({ where: { id }, data: { statut } });
}

