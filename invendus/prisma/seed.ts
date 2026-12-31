// Démonstration : commerces fictifs en France et au Maroc. Refuse une base contenant des comptes.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import * as comptes from "../src/lib/comptes";
import { prisma } from "../src/lib/db";
import { reserver } from "../src/lib/paniers";

const MDP = process.env.DEMO_MOT_DE_PASSE ?? randomBytes(9).toString("base64url");
const compte = async (nom: string, email: string) => (await comptes.lireSession(await comptes.inscrire({ nom, email, telephone: "0600000000", motDePasse: MDP })))!;

async function main() {
  if (await prisma.utilisateur.count()) throw new Error("La base contient déjà des comptes : seed annulé.");
  const admin = await compte("Admin Démo", "admin@exemple.test");
  await prisma.utilisateur.update({ where: { id: admin.id }, data: { admin: true } });
  const client = await compte("Client Démo", "client@exemple.test");

  const H = 3600_000;
  const base = Math.ceil(Date.now() / (H / 2)) * (H / 2);
  const commerces: [string, string, string, string, number, number, string, number, number, number, string][] = [
    ["Boulangerie Démo du Canal", "Boulangerie", "FR", "Paris", 48.871, 2.365, "Panier pains et viennoiseries", 1200, 400, 5, "gluten, lait, œufs"],
    ["Traiteur Démo Croix-Rousse", "Traiteur", "FR", "Lyon", 45.774, 4.832, "Panier repas du soir", 1800, 650, 2, "gluten, lait, moutarde"],
    ["Pâtisserie Démo Maârif", "Pâtisserie", "MA", "Casablanca", 33.58, -7.632, "Assortiment de pâtisseries", 9000, 3500, 6, "gluten, amandes, œufs"],
    ["Restaurant Démo Agdal", "Restaurant", "MA", "Rabat", 34.0, -6.85, "Tajine et salades du jour", 12000, 4500, 3, ""],
  ];
  for (const [i, [nom, type, pays, ville, latitude, longitude, titre, prixInitial, prix, quantite, allergenes]] of commerces.entries()) {
    const u = await compte(`Commerçant Démo ${i + 1}`, `commerce${i + 1}@exemple.test`);
    const p = await prisma.panier.create({
      data: {
        titre, prixInitial, prix, quantite, restant: quantite, allergenes: allergenes || null, description: "Selon les invendus du jour.",
        retraitDebut: new Date(base + H), retraitFin: new Date(base + 3 * H),
        commerce: { create: { proprietaireId: u.id, nom, type, pays, ville, latitude, longitude, identifiant: "0".repeat(pays === "MA" ? 15 : 14), adresse: "1 rue des Exemples", telephone: "0500000000", statut: "VALIDE" } },
      },
    });
    if (i === 0) await reserver(client.id, p.id, 2);
  }
  console.log(`Démo prête. Comptes : admin@, client@, commerce1@ à commerce4@exemple.test   Mot de passe : ${MDP}`);
}
main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
