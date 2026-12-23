import test from "node:test";
import assert from "node:assert/strict";
import { calculerTotaux, centimes, enDecimal, entier, part, statutFacture, totalLigne } from "../../src/lib/calculs";
import { montantEnLettres, nombreEnLettres } from "../../src/lib/lettres";
import { iceValide, sirenValide, siretValide, tvaIntraValide } from "../../src/lib/identifiants";
import { aujourdhuiPour, iso, jour } from "../../src/lib/dates";
import { peut } from "../../src/lib/droits";

test("conversion décimale exacte", () => {
  assert.equal(centimes("1.005"), 101);
  assert.equal(centimes("-0.5"), -50);
  assert.equal(centimes("0.29"), 29);
  assert.equal(entier("999999999999.99", 2), 99999999999999);
  assert.equal(enDecimal(-5), "-0.05");
  assert.equal(enDecimal(123456), "1234.56");
  assert.throws(() => centimes("1e5"));
});
test("total de ligne : quantité, remise, arrondi", () => {
  assert.equal(totalLigne({ quantite: "2.5", prixHt: "99.99", remise: "10", tauxTva: "20" }), 22498);
  assert.equal(totalLigne({ quantite: "-1", prixHt: "0.05", remise: "50", tauxTva: "0" }), -3);
  assert.equal(totalLigne({ quantite: "99999", prixHt: "9999999.99", remise: "0", tauxTva: "0" }), 99998999900001);
});
test("TVA par taux", () => {
  const t = calculerTotaux([
    { quantite: 3, prixHt: "33.33", remise: 0, tauxTva: 20 },
    { quantite: 1, prixHt: "10.01", remise: 0, tauxTva: "5.5" },
    { quantite: 1, prixHt: "0.02", remise: 0, tauxTva: 20 },
  ]);
  assert.deepEqual(t.ventilation, [
    { taux: 20, base: 10001, tva: 2000 },
    { taux: 5.5, base: 1001, tva: 55 },
  ]);
  assert.equal(t.ttc, 13057);
  assert.equal(part(10001, 33.33), 3333);
});
test("statut de facture", () => {
  const f = { statut: "Validée", totalTtc: 100, dateEcheance: jour("2026-03-10") };
  assert.equal(statutFacture({ ...f, solde: 100 }, jour("2026-03-10")!), "À payer");
  assert.equal(statutFacture({ ...f, solde: 100 }, jour("2026-03-11")!), "En retard");
  assert.equal(statutFacture({ ...f, solde: 40 }, jour("2026-03-01")!), "Partielle");
  assert.equal(statutFacture({ ...f, solde: 0 }, jour("2026-05-01")!), "Payée");
  assert.equal(statutFacture({ ...f, solde: -1 }, jour("2026-05-01")!), "À rembourser");
});
test("nombres en lettres", () => {
  const cas: [number, string][] = [
    [0, "zéro"], [21, "vingt et un"], [71, "soixante et onze"], [77, "soixante-dix-sept"], [80, "quatre-vingts"],
    [81, "quatre-vingt-un"], [91, "quatre-vingt-onze"], [100, "cent"], [200, "deux cents"], [201, "deux cent un"],
    [1000, "mille"], [80000, "quatre-vingt mille"], [200000, "deux cent mille"], [1984, "mille neuf cent quatre-vingt-quatre"],
    [200000000, "deux cents millions"],
  ];
  for (const [n, t] of cas) assert.equal(nombreEnLettres(n), t);
  assert.equal(montantEnLettres(100000000, "MAD"), "un million de dirhams");
  assert.equal(montantEnLettres(120050, "MAD"), "mille deux cents dirhams et cinquante centimes");
  assert.equal(montantEnLettres(200000000, "EUR"), "deux millions d'euros");
});
test("identifiants légaux", () => {
  assert.ok(iceValide("001234567000089"));
  assert.ok(!iceValide("00123456700008"));
  assert.ok(sirenValide("732829320"));
  assert.ok(!sirenValide("732829321"));
  assert.ok(siretValide("73282932000074"));
  assert.ok(tvaIntraValide("FR44732829320"));
  assert.ok(!tvaIntraValide("FR4473282932"));
});
test("dates métier", () => {
  assert.equal(jour("2026-02-30"), null);
  assert.equal(iso(aujourdhuiPour("FR", new Date("2026-06-30T22:30:00Z"))), "2026-07-01");
});
test("droits par rôle", () => {
  assert.ok(!peut("Commercial", "factures"));
  assert.ok(!peut("Comptable", "ventes"));
  assert.ok(!peut("Lecture", "tiers"));
  assert.ok(!peut("inconnu", "lire"));
});
