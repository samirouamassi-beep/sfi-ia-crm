// Tests sur une vraie base Postgres. TEST_DATABASE_URL doit viser une base DÉDIÉE : elle est vidée.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5432/invendus_test";
if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error("La base de test doit contenir « test » dans son nom.");

let P: typeof import("../../src/lib/paniers");
let C: typeof import("../../src/lib/comptes");
let M: typeof import("../../src/lib/commerces");
let D: typeof import("../../src/lib/db");

const ref = new Date("2026-07-01T10:00:00Z"); // midi à Paris
const pendant = new Date("2026-07-01T17:00:00Z");
const apres = new Date("2026-07-01T18:00:00Z");
let n = 0;
const compte = async () => (await C.lireSession(await C.inscrire({ nom: "Test", email: `t${++n}@exemple.test`, telephone: "0600000000", motDePasse: "motdepasse-test" })))!.id;
const fiche = { nom: "Boulangerie Test", type: "Boulangerie", pays: "FR", identifiant: "732 829 320 00074", adresse: "1 rue A", ville: "Paris", telephone: "0100000000" };
const offre = { titre: "Panier", prixInitial: "12", prix: "4,50", quantite: "3", debut: "18:30", fin: "19:30" };
const commerce = async () => {
  const id = await compte();
  const c = await M.enregistrerCommerce(id, fiche);
  await M.changerStatutCommerce({ admin: true }, c.id, "VALIDE");
  return id;
};
const restant = async (id: string) => (await D.prisma.panier.findUniqueOrThrow({ where: { id } })).restant;

before(async () => {
  [D, C, M, P] = [await import("../../src/lib/db"), await import("../../src/lib/comptes"), await import("../../src/lib/commerces"), await import("../../src/lib/paniers")];
  await D.prisma.$executeRawUnsafe(`TRUNCATE "Utilisateur", "TentativeConnexion" CASCADE`);
});
after(() => D.prisma.$disconnect());

test("un commerce non validé ne publie pas ; seul un admin valide", async () => {
  const id = await compte();
  const c = await M.enregistrerCommerce(id, fiche);
  await assert.rejects(P.publierPanier(id, offre, ref), /validé/);
  await assert.rejects(M.changerStatutCommerce({ admin: false }, c.id, "VALIDE"), /administrateur/);
});
test("changer de nom relance la vérification, sans lever une suspension", async () => {
  const id = await commerce();
  assert.equal((await M.enregistrerCommerce(id, { ...fiche, telephone: "0100000001" })).statut, "VALIDE");
  const c = await M.enregistrerCommerce(id, { ...fiche, nom: "Autre", pays: "MA" });
  assert.deepEqual([c.statut, c.pays], ["EN_ATTENTE", "FR"]);
  await M.changerStatutCommerce({ admin: true }, c.id, "SUSPENDU");
  assert.equal((await M.enregistrerCommerce(id, { ...fiche, nom: "Encore" })).statut, "SUSPENDU");
});
test("prix incohérent refusé", async () => {
  const id = await commerce();
  await assert.rejects(P.publierPanier(id, { ...offre, prix: "12" }, ref), /inférieur/);
});
test("dix clients simultanés, trois paniers : exactement trois réservations", async () => {
  const p = await P.publierPanier(await commerce(), offre, ref);
  const clients = await Promise.all(Array.from({ length: 10 }, compte));
  const r = await Promise.allSettled(clients.map((c) => P.reserver(c, p.id, 1, ref)));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 3);
  assert.equal(await restant(p.id), 0);
});
test("limite par client, même en rafale", async () => {
  const p = await P.publierPanier(await commerce(), { ...offre, quantite: "20" }, ref);
  const c = await compte();
  const r = await Promise.allSettled(Array.from({ length: 5 }, () => P.reserver(c, p.id, 2, ref)));
  assert.equal(r.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await restant(p.id), 18);
  for (const q of [0, 4, 1.5, "x", -1]) await assert.rejects(P.reserver(c, p.id, q, ref), /Choisissez/);
});
test("annuler rend le stock une seule fois, et plus après l'ouverture du retrait", async () => {
  const p = await P.publierPanier(await commerce(), offre, ref);
  const c = await compte();
  const r = await P.reserver(c, p.id, 2, ref);
  assert.equal(r.total, 900);
  await assert.rejects(P.annulerReservation(await compte(), r.id, ref), /introuvable/);
  await assert.rejects(P.annulerReservation(c, r.id, pendant), /commencé/);
  const essais = await Promise.allSettled([P.annulerReservation(c, r.id, ref), P.annulerReservation(c, r.id, ref)]);
  assert.equal(essais.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(await restant(p.id), 3);
});
test("retrait : réservé au commerce concerné, statistiques du mois", async () => {
  const pro = await commerce();
  const p = await P.publierPanier(pro, offre, ref);
  const [a, b] = [await P.reserver(await compte(), p.id, 2, ref), await P.reserver(await compte(), p.id, 1, ref)];
  await assert.rejects(P.cloturerReservation(await commerce(), a.id, "RECUPEREE", pendant), /introuvable/);
  await P.cloturerReservation(pro, a.id, "RECUPEREE", pendant);
  await assert.rejects(P.cloturerReservation(pro, a.id, "ABSENT", apres), /déjà clôturée/);
  await assert.rejects(P.cloturerReservation(pro, b.id, "ABSENT", pendant), /Attendez/);
  await P.cloturerReservation(pro, b.id, "ABSENT", apres);
  const t = await P.tableauCommerce({ id: p.commerceId, pays: "FR" }, apres);
  assert.deepEqual([t.sauves, t.recettes, t.absents, t.paniers.length], [2, 900, 1, 0]);
});
test("trois absences bloquent les réservations", async () => {
  const pro = await commerce();
  const c = await compte();
  for (let i = 0; i < 3; i++) {
    const p = await P.publierPanier(pro, offre, ref);
    const r = await P.reserver(c, p.id, 1, ref);
    await D.prisma.reservation.update({ where: { id: r.id }, data: { createdAt: ref } });
    await P.cloturerReservation(pro, r.id, "ABSENT", apres);
  }
  const p = await P.publierPanier(pro, offre, ref);
  await assert.rejects(P.reserver(c, p.id, 1, ref), /suspendue/);
});
test("offres visibles : ni arrêtées, ni expirées, ni d'un commerce suspendu", async () => {
  const pro = await commerce();
  const p = await P.publierPanier(pro, offre, ref);
  const visible = async (d = ref) => (await P.offresDuMoment({}, d)).some((x) => x.id === p.id);
  assert.ok(await visible());
  assert.ok(!(await visible(apres)));
  await assert.rejects(P.reserver(await compte(), p.id, 1, apres), /Trop tard/);
  await assert.rejects(P.reserver(pro, p.id, 1, ref), /propres paniers/);
  await M.changerStatutCommerce({ admin: true }, p.commerceId, "SUSPENDU");
  assert.ok(!(await visible()));
  await M.changerStatutCommerce({ admin: true }, p.commerceId, "VALIDE");
  await assert.rejects(P.retirerPanier(await commerce(), p.id), /introuvable/);
  await P.retirerPanier(pro, p.id);
  assert.ok(!(await visible()));
});
test("suppression du compte : bloquée si une réservation court, puis anonymisée", async () => {
  const pro = await commerce();
  const p = await P.publierPanier(pro, offre, ref);
  await D.prisma.panier.update({ where: { id: p.id }, data: { retraitDebut: new Date(Date.now() + 3600_000), retraitFin: new Date(Date.now() + 7200_000) } });
  const c = await compte();
  const r = await P.reserver(c, p.id, 1);
  await assert.rejects(C.supprimerCompte(c, "faux"), /incorrect/);
  await assert.rejects(C.supprimerCompte(c, "motdepasse-test"), /en cours/);
  await assert.rejects(C.supprimerCompte(pro, "motdepasse-test"), /en cours/);
  await P.annulerReservation(c, r.id);
  await C.supprimerCompte(c, "motdepasse-test");
  await C.supprimerCompte(pro, "motdepasse-test");
  const u = await D.prisma.utilisateur.findUniqueOrThrow({ where: { id: c }, include: { sessions: true } });
  assert.deepEqual([u.nom, u.telephone, u.sessions.length], ["Compte supprimé", "", 0]);
  assert.equal(await P.lirePanier(p.id), null);
});
test("connexion limitée après dix échecs", async () => {
  await compte();
  const email = `t${n}@exemple.test`;
  for (let i = 0; i < 10; i++) await assert.rejects(C.connecter(email, "faux"), /incorrect/);
  await assert.rejects(C.connecter(email, "motdepasse-test"), /Trop de tentatives/);
});
