// Tests sur une vraie base Postgres. TEST_DATABASE_URL doit viser une base DÉDIÉE : elle est vidée.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import type { Ctx } from "../../src/lib/ventes";
import { fauxSmtp } from "../faux-smtp";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/erp_test";
if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error("La base de test doit contenir « test » dans son nom.");

let V: typeof import("../../src/lib/ventes");
let C: typeof import("../../src/lib/comptes");
let D: typeof import("../../src/lib/db");
let ma: Ctx, fr: Ctx, clientMa: string, clientFr: string;
const auj = new Date("2026-05-10T00:00:00Z");

const ligne = (prixHt: string, tauxTva = "20", quantite = "1") => ({ designation: "Prestation", nature: "Service", unite: "jour", quantite, prixHt, remise: "0", tauxTva });
const saisie = (clientId: string, lignes = [ligne("1000")]) => ({ clientId, delaiJours: 30, lignes });
const lire = (c: Ctx, id: string) => D.basePour(c.societeId).document.findFirstOrThrow({ where: { id }, include: { lignes: { orderBy: { ordre: "asc" } } } });
const facture = async (c: Ctx, client: string, lignes = [ligne("1000")]) => {
  const id = await V.enregistrerBrouillon(c, "FACTURE", saisie(client, lignes));
  await V.validerDocument(c, id);
  return id;
};

before(async () => {
  [D, C, V] = [await import("../../src/lib/db"), await import("../../src/lib/comptes"), await import("../../src/lib/ventes")];
  await D.prisma.$executeRawUnsafe(`TRUNCATE "Societe", "Utilisateur", "TentativeConnexion" CASCADE`);
  const creer = async (pays: string, email: string): Promise<Ctx> => {
    const s = await C.lireSession(await C.inscrire({ societe: `Test ${pays}`, pays, nom: "Admin", email, motDePasse: "motdepasse-test" }));
    return { societeId: s!.societe.id, utilisateurId: s!.utilisateur.id, role: s!.role, aujourdhui: auj };
  };
  ma = await creer("MA", "ma@test.ma");
  fr = await creer("FR", "fr@test.fr");
  await D.prisma.societe.update({ where: { id: ma.societeId }, data: { adresse: "1 rue A", ville: "Rabat", ice: "001234567000089", identifiantFiscal: "123", registreCommerce: "456" } });
  await D.prisma.societe.update({ where: { id: fr.societeId }, data: { adresse: "1 rue B", ville: "Paris", siret: "73282932000074", tvaIntra: "FR44732829320" } });
  clientMa = (await D.basePour(ma.societeId).client.create({ data: { societeId: ma.societeId, nom: "Client MA", type: "Entreprise", pays: "MA", adresse: "x", ville: "Casa", ice: "001234567000011" } })).id;
  clientFr = (await D.basePour(fr.societeId).client.create({ data: { societeId: fr.societeId, nom: "Client FR", type: "Entreprise", pays: "FR", adresse: "x", ville: "Lyon", siren: "732829320" } })).id;
});
after(() => D.prisma.$disconnect());

test("cloisonnement : une société ne voit ni n'utilise les données d'une autre", async () => {
  const id = await facture(ma, clientMa);
  const base = D.basePour(fr.societeId);
  assert.equal(await base.document.findUnique({ where: { id } }), null);
  assert.equal(await base.document.count({ where: { OR: [{ id }, { societeId: ma.societeId }] } }), 0);
  assert.equal((await base.client.updateMany({ where: { id: clientMa }, data: { nom: "pirate" } })).count, 0);
  await assert.rejects(V.enregistrerBrouillon(fr, "FACTURE", saisie(clientMa)), /Client introuvable/);
  await assert.rejects(V.enregistrerReglement(fr, id, { date: "2026-05-01", montant: "1", mode: "Virement" }), /introuvable/);
  await assert.rejects(V.creerAvoir(fr, id), /introuvable/);
  // La base elle-même refuse le lien croisé.
  await assert.rejects(D.prisma.document.create({ data: { societeId: fr.societeId, type: "DEVIS", statut: "Brouillon", clientId: clientMa } }));
});

test("numérotation continue, même avec des validations simultanées", async () => {
  const ids = await Promise.all(Array.from({ length: 8 }, () => V.enregistrerBrouillon(fr, "FACTURE", saisie(clientFr))));
  const numeros = await Promise.all(ids.map((i) => V.validerDocument(fr, i)));
  assert.deepEqual([...numeros].sort(), Array.from({ length: 8 }, (_, i) => `FA-2026-000${i + 1}`));
  // Une double validation ne consomme pas de numéro.
  await assert.rejects(V.validerDocument(fr, ids[0]), /déjà validé/);
  const seul = await V.enregistrerBrouillon(fr, "FACTURE", saisie(clientFr));
  const r = await Promise.allSettled([V.validerDocument(fr, seul), V.validerDocument(fr, seul)]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await lire(fr, seul)).numero, "FA-2026-0009");
});

test("une facture validée est inaltérable, même en SQL direct", async () => {
  const id = await facture(ma, clientMa);
  await assert.rejects(V.enregistrerBrouillon(ma, "FACTURE", saisie(clientMa), id), /brouillon/);
  await assert.rejects(V.supprimerBrouillon(ma, id), /brouillon/);
  await assert.rejects(D.prisma.document.update({ where: { id }, data: { totalTtc: 1 } }), /modification interdite/);
  await assert.rejects(D.prisma.document.delete({ where: { id } }), /interdite|constraint/);
  await assert.rejects(D.prisma.ligneDocument.updateMany({ where: { documentId: id }, data: { prixHt: 1 } }), /non modifiables/);
  // Les coordonnées restent celles du jour d'émission.
  await D.prisma.client.update({ where: { id: clientMa }, data: { ville: "Tanger" } });
  assert.equal(((await lire(ma, id)).acheteur as { ville: string }).ville, "Casa");
});

test("mentions obligatoires et motif d'exonération bloquent la validation sans consommer de numéro", async () => {
  const c = await D.basePour(ma.societeId).client.create({ data: { societeId: ma.societeId, nom: "Sans ICE", type: "Entreprise", pays: "MA", adresse: "x", ville: "Fès" } });
  const avant = await D.basePour(ma.societeId).compteur.findFirst({ where: { type: "FACTURE" } });
  await assert.rejects(facture(ma, c.id), /ICE du client/);
  await assert.rejects(facture(ma, clientMa, [ligne("10", "0")]), /exonération/);
  await assert.rejects(V.enregistrerBrouillon(ma, "FACTURE", saisie(clientMa, [ligne("10", "5.5")])), /Taux de TVA/);
  assert.deepEqual(await D.basePour(ma.societeId).compteur.findFirst({ where: { type: "FACTURE" } }), avant);
});

test("cycle complet : devis, commande, acompte, solde, règlements, avoir", async () => {
  const devis = await V.enregistrerBrouillon(ma, "DEVIS", saisie(clientMa, [ligne("1000.01", "20", "3"), ligne("500", "10")]));
  await V.validerDocument(ma, devis);
  await assert.rejects(V.creerCommandeDepuisDevis(ma, devis), /accepté/);
  await V.changerStatut(ma, devis, "Accepté");
  const cde = await V.creerCommandeDepuisDevis(ma, devis);
  await assert.rejects(V.creerCommandeDepuisDevis(ma, devis), /déjà/);
  await assert.rejects(V.facturer(ma, devis), /facturez la commande/);
  await V.validerDocument(ma, cde);

  const acompte = await V.facturerAcompte(ma, cde, 30);
  await assert.rejects(V.facturer(ma, cde), /brouillon/);
  await V.validerDocument(ma, acompte);
  assert.equal((await lire(ma, acompte)).totalHt.toString(), "1050.01");
  await assert.rejects(V.facturerAcompte(ma, cde, 80), /cumul/);

  const solde = await V.facturer(ma, cde);
  await V.validerDocument(ma, solde);
  assert.equal((await lire(ma, solde)).totalHt.toString(), "2450.02"); // 3500.03 − 1050.01
  assert.equal((await lire(ma, cde)).statut, "Facturée");
  await assert.rejects(V.facturer(ma, cde), /confirmée/);
  await assert.rejects(V.creerAvoir(ma, acompte), /solde/);

  const ttc = (await lire(ma, solde)).totalTtc.toString();
  await V.enregistrerReglement(ma, solde, { date: "2026-05-02", montant: "1000", mode: "Chèque" });
  await assert.rejects(V.enregistrerReglement(ma, solde, { date: "2026-05-02", montant: ttc, mode: "Chèque" }), /dépasse/);
  await assert.rejects(V.enregistrerReglement(ma, solde, { date: "2027-01-01", montant: "1", mode: "Chèque" }), /futur/);

  const avoir = await V.creerAvoir(ma, solde);
  assert.equal(await V.creerAvoir(ma, solde), avoir); // un seul brouillon à la fois
  await V.validerDocument(ma, avoir);
  assert.equal((await lire(ma, solde)).solde.toString(), "-1000"); // trop-perçu à rembourser
  await V.enregistrerReglement(ma, solde, { date: "2026-05-03", montant: "1000", mode: "Virement" });
  assert.equal((await lire(ma, solde)).solde.toString(), "0");
  assert.equal((await lire(ma, cde)).statut, "Confirmée");
  await assert.rejects(V.validerDocument(ma, await V.creerAvoir(ma, solde)), /dépasse/);
});

test("règlements simultanés : pas de double encaissement", async () => {
  const id = await facture(ma, clientMa); // 1200 TTC
  const r = await Promise.allSettled([1, 2, 3].map(() => V.enregistrerReglement(ma, id, { date: "2026-05-01", montant: "700", mode: "Virement" })));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal((await lire(ma, id)).solde.toString(), "500");
  const reg = await D.basePour(ma.societeId).reglement.findFirstOrThrow({ where: { factureId: id } });
  await V.annulerReglement(ma, reg.id);
  assert.equal((await lire(ma, id)).solde.toString(), "1200");
});

test("double clic sur « Facturer » : une seule facture", async () => {
  const cde = await V.enregistrerBrouillon(ma, "COMMANDE", saisie(clientMa));
  await V.validerDocument(ma, cde);
  const r = await Promise.allSettled([V.facturer(ma, cde), V.facturer(ma, cde)]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
});

test("droits par rôle", async () => {
  const id = await V.enregistrerBrouillon(ma, "FACTURE", saisie(clientMa));
  const commercial = { ...ma, role: "Commercial" };
  await assert.rejects(V.validerDocument(commercial, id), /rôle/);
  await assert.rejects(V.supprimerBrouillon(commercial, id), /rôle/);
  await assert.rejects(V.enregistrerBrouillon({ ...ma, role: "Lecture" }, "DEVIS", saisie(clientMa)), /rôle/);
  await assert.rejects(C.inviter(commercial, { email: "a@b.fr", role: "Lecture" }), /rôle/);
});

test("invitation, accès multi-sociétés, retrait immédiat", async () => {
  const jeton = await C.inviter(ma, { email: "Fr@Test.fr", role: "Comptable" });
  await assert.rejects(C.accepterInvitation(jeton, { motDePasse: "mauvais-mdp" }), /incorrect/);
  const session = await C.accepterInvitation(jeton, { motDePasse: "motdepasse-test" });
  await assert.rejects(C.accepterInvitation(jeton, { motDePasse: "motdepasse-test" }), /plus valable/);
  const s = (await C.lireSession(session))!;
  assert.equal(s.role, "Comptable");
  assert.equal(s.societes.length, 2);
  await C.changerSociete(session, fr.utilisateurId, fr.societeId);
  assert.equal((await C.lireSession(session))!.role, "Administrateur");
  await C.changerSociete(session, fr.utilisateurId, ma.societeId);
  const adh = await D.prisma.adhesion.findFirstOrThrow({ where: { societeId: ma.societeId, utilisateurId: fr.utilisateurId } });
  await assert.rejects(C.modifierMembre(fr, adh.id, null), /introuvable/); // admin d'une autre société
  await C.modifierMembre(ma, adh.id, null);
  assert.equal(await C.lireSession(session), null);
  await assert.rejects(C.changerSociete(session, fr.utilisateurId, ma.societeId), /introuvable/);
  const seulAdmin = await D.prisma.adhesion.findFirstOrThrow({ where: { societeId: ma.societeId } });
  await assert.rejects(C.modifierMembre(ma, seulAdmin.id, "Lecture"), /au moins un administrateur/);
});

test("connexion : blocage après 10 échecs", async () => {
  await C.connecter("MA@test.ma", "motdepasse-test");
  for (let i = 0; i < 10; i++) await assert.rejects(C.connecter("ma@test.ma", "faux"), /incorrect/);
  await assert.rejects(C.connecter("ma@test.ma", "motdepasse-test"), /Trop de tentatives/);
});

test("mot de passe oublié : usage unique, limite, sessions fermées", async () => {
  assert.equal(await C.demanderReinitialisation("inconnu@test.fr"), null);
  const session = await C.connecter("fr@test.fr", "motdepasse-test");
  const [a, b] = [(await C.demanderReinitialisation("FR@test.fr"))!, (await C.demanderReinitialisation("fr@test.fr"))!];
  assert.ok(await C.demanderReinitialisation("fr@test.fr"));
  assert.equal(await C.demanderReinitialisation("fr@test.fr"), null); // 3 demandes par heure
  await assert.rejects(C.reinitialiser(a.jeton, "court"), /10 caractères/);
  const r = await Promise.allSettled([C.reinitialiser(a.jeton, "nouveau-mdp-1"), C.reinitialiser(a.jeton, "nouveau-mdp-2")]);
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  await assert.rejects(C.reinitialiser(b.jeton, "nouveau-mdp-3"), /plus valable/); // les autres liens tombent aussi
  assert.equal(await C.lireSession(session), null);
  await assert.rejects(C.connecter("fr@test.fr", "motdepasse-test"), /incorrect/);
  const d = (await C.demanderReinitialisation("ma@test.ma"))!;
  await D.prisma.reinitialisation.updateMany({ data: { expireLe: new Date(0) } });
  await assert.rejects(C.reinitialiser(d.jeton, "nouveau-mdp-4"), /plus valable/);
});

test("envoi d'un document et relance par email", async () => {
  const { envoyerDocument, PLAFOND_QUOTIDIEN } = await import("../../src/lib/envois");
  const smtp = await fauxSmtp(2599);
  try {
    const id = await facture(ma, clientMa);
    const ctx = { ...ma, email: "ma@test.ma" };
    const mail = { a: "client@test.ma", sujet: "Facture é", message: "Bonjour" };
    await assert.rejects(envoyerDocument(ctx, id, mail, false), /pas configuré/);
    Object.assign(process.env, { SMTP_HOTE: "127.0.0.1", SMTP_PORT: "2599", SMTP_UTILISATEUR: "envoi@test.ma", SMTP_MOT_DE_PASSE: "faux" });
    await assert.rejects(envoyerDocument(ctx, id, mail, false), /refuse les identifiants/);
    process.env.SMTP_MOT_DE_PASSE = "secret";
    await envoyerDocument(ctx, id, mail, false);
    assert.equal(smtp.messages.length, 1);
    assert.equal(smtp.messages[0].a, "client@test.ma");
    assert.match(smtp.messages[0].brut, /filename=FA-2026-\d+\.pdf/);
    assert.match(smtp.messages[0].brut, /^Reply-To: .*ma@test\.ma/m);

    await assert.rejects(envoyerDocument(ctx, id, { ...mail, a: "a@b.fr, c@d.fr" }, false), /invalide/);
    await assert.rejects(envoyerDocument({ ...ctx, role: "Commercial" }, id, mail, false), /rôle/);
    await assert.rejects(envoyerDocument({ ...fr, email: "x@y.fr" }, id, mail, false), /introuvable/);
    await assert.rejects(envoyerDocument(ctx, id, mail, true), /échue/); // pas encore échue
    await assert.rejects(envoyerDocument(ctx, await V.enregistrerBrouillon(ma, "FACTURE", saisie(clientMa)), mail, false), /Validez/);
    assert.equal(smtp.messages.length, 1);

    await envoyerDocument({ ...ctx, aujourdhui: new Date("2026-09-01T00:00:00Z") }, id, mail, true);
    const base = D.basePour(ma.societeId);
    assert.equal(await base.relance.count({ where: { factureId: id } }), 1);
    await base.evenement.createMany({ data: Array.from({ length: PLAFOND_QUOTIDIEN }, () => ({ societeId: ma.societeId, action: "Email envoyé (test)" })) });
    await assert.rejects(envoyerDocument(ctx, id, mail, false), /Limite/);
  } finally {
    smtp.fermer();
  }
});
