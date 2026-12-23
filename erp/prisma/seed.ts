// Démonstration : deux sociétés fictives (Maroc, France), sur 8 mois d'activité.
// Refuse de s'exécuter si la base contient déjà un compte : ne vide jamais rien.
import "dotenv/config";
import { randomBytes } from "node:crypto";
import * as comptes from "../src/lib/comptes";
import { basePour, prisma } from "../src/lib/db";
import { ajouterJours, aujourdhuiPour, iso } from "../src/lib/dates";
import * as v from "../src/lib/ventes";

const MDP = process.env.DEMO_MOT_DE_PASSE ?? randomBytes(9).toString("base64url");
const auj = aujourdhuiPour("MA");
let graine = 7;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
const parmi = <T>(t: T[]) => t[Math.floor(alea() * t.length)];

type Art = [reference: string, designation: string, nature: string, unite: string, prix: string];
async function peupler(societeId: string, utilisateurId: string, pays: "MA" | "FR", clients: Record<string, string>[], articles: Art[]) {
  const base = basePour(societeId);
  const ctx = (d: Date): v.Ctx => ({ societeId, utilisateurId, role: "Administrateur", aujourdhui: d });
  const cs: { id: string }[] = [];
  for (const c of clients) cs.push(await base.client.create({ data: { societeId, pays, type: "Entreprise", nom: c.nom, ...c } }));
  const as: Awaited<ReturnType<typeof base.article.create>>[] = [];
  for (const [reference, designation, nature, unite, prixHt] of articles)
    as.push(await base.article.create({ data: { societeId, reference, designation, nature, unite, prixHt, tauxTva: 20 } }));

  const saisie = () => ({
    clientId: parmi(cs).id, delaiJours: 30, objet: parmi(["Projet annuel", "Extension du site", "Maintenance trimestrielle", "Remise à niveau"]),
    lignes: Array.from({ length: 1 + Math.floor(alea() * 3) }, () => {
      const a = parmi(as);
      return { articleId: a.id, designation: a.designation, nature: a.nature, unite: a.unite, quantite: String(1 + Math.floor(alea() * 6)), prixHt: a.prixHt.toFixed(2), remise: alea() > 0.8 ? "5" : "0", tauxTva: "20" };
    }),
  });
  // Ordre chronologique : la numérotation suit les dates, comme en réel.
  for (let j = 235; j >= 2; j -= 8 + Math.floor(alea() * 5)) {
    const d = ajouterJours(auj, -j);
    const devis = await v.enregistrerBrouillon(ctx(d), "DEVIS", saisie());
    await v.validerDocument(ctx(d), devis);
    if (j < 25) continue; // devis récents : en attente
    if (alea() < 0.15) { await v.changerStatut(ctx(d), devis, "Refusé"); continue; }
    await v.changerStatut(ctx(d), devis, "Accepté");
    const cde = await v.creerCommandeDepuisDevis(ctx(d), devis);
    await v.validerDocument(ctx(d), cde);
    if (j < 40) { await v.validerDocument(ctx(d), await v.facturerAcompte(ctx(d), cde, 30)); continue; }
    const f = await v.facturer(ctx(d), cde);
    await v.validerDocument(ctx(d), f);
    const doc = await base.document.findFirstOrThrow({ where: { id: f } });
    if (alea() < 0.1) { await v.validerDocument(ctx(d), await v.creerAvoir(ctx(d), f)); continue; }
    const paye = ajouterJours(doc.dateEcheance!, Math.floor(alea() * 20) - 10);
    if (paye <= auj && alea() > 0.2)
      await v.enregistrerReglement(ctx(auj), f, { date: iso(paye), montant: alea() > 0.15 ? doc.solde.toFixed(2) : (Number(doc.solde) / 2).toFixed(2), mode: parmi(["Virement", "Chèque"]) });
  }
  await v.enregistrerBrouillon(ctx(auj), "FACTURE", saisie());
}

async function main() {
  if (await prisma.utilisateur.count()) throw new Error("La base contient déjà des comptes : seed annulé.");
  const s1 = (await comptes.lireSession(await comptes.inscrire({ societe: "Atlas Hydro Démo", pays: "MA", nom: "Compte Démo", email: "demo@exemple.test", motDePasse: MDP })))!;
  const uid = s1.utilisateur.id;
  const fr = await comptes.creerSociete({ role: "Administrateur", utilisateurId: uid }, { societe: "Rive Conseil Démo", pays: "FR" });
  await prisma.societe.update({ where: { id: s1.societe.id }, data: { formeJuridique: "SARL", capital: "500 000 DH", adresse: "12 avenue des Exemples", codePostal: "10000", ville: "Rabat", ice: "000000000000001", identifiantFiscal: "00000001", registreCommerce: "Rabat 00001", taxeProfessionnelle: "00000001", banque: "Banque Démo", iban: "000000000000000000000001" } });
  await prisma.societe.update({ where: { id: fr }, data: { formeJuridique: "SAS", capital: "10 000 €", adresse: "3 rue des Exemples", codePostal: "69000", ville: "Lyon", siret: "00000000000000", tvaIntra: "FR00000000000", registreCommerce: "Lyon 000 000 000" } });
  await peupler(s1.societe.id, uid, "MA", [
    { nom: "Régie Démo des Eaux", type: "Administration", adresse: "1 place A", ville: "Tanger", ice: "000000000000011", contact: "Service achats", email: "achats@regie.test" },
    { nom: "Agro Souss Démo", adresse: "Zone industrielle", ville: "Agadir", ice: "000000000000012", email: "compta@agro.test" },
    { nom: "Textile Nord Démo", adresse: "Route de Tétouan", ville: "Tétouan", ice: "000000000000013" },
    { nom: "Hôtel Médina Démo", adresse: "5 rue du Port", ville: "Essaouira", ice: "000000000000014" },
  ], [["CAPT-01", "Capteur de niveau", "Bien", "unité", "4200"], ["DEB-02", "Débitmètre électromagnétique", "Bien", "unité", "11800"], ["AUT-10", "Automate de télégestion", "Bien", "unité", "18500"], ["PREST-J", "Ingénieur automaticien", "Service", "jour", "3500"], ["MAINT-T", "Maintenance trimestrielle", "Service", "forfait", "9000"]]);
  await peupler(fr, uid, "FR", [
    { nom: "Menuiserie Démo", adresse: "8 rue du Bois", codePostal: "38000", ville: "Grenoble", siren: "000000000" },
    { nom: "Clinique Démo", adresse: "2 allée des Soins", codePostal: "69003", ville: "Lyon", siren: "000000018" },
    { nom: "Logistique Démo", adresse: "Quai 4", codePostal: "13002", ville: "Marseille", siren: "000000026" },
  ], [["CONS-J", "Consultant senior", "Service", "jour", "850"], ["AUDIT", "Audit d'organisation", "Service", "forfait", "4800"], ["FORM", "Formation intra", "Service", "jour", "1200"], ["LIC", "Licence logicielle", "Bien", "unité", "390"]]);
  console.log(`Démo prête. Email : demo@exemple.test   Mot de passe : ${MDP}`);
}
main().catch((e) => { console.error(e.message ?? e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
