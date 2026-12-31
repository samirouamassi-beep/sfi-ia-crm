import test from "node:test";
import assert from "node:assert/strict";
import { centimes, distanceKm, formatDistance, reduction } from "../../src/lib/format";
import { identifiantValide } from "../../src/lib/identifiants";
import { creneauDuJour, debutDuMois } from "../../src/lib/temps";

const iso = (r: ReturnType<typeof creneauDuJour>) => ("erreur" in r ? r.erreur : [r.debut.toISOString(), r.fin.toISOString()]);

test("montants saisis", () => {
  assert.equal(centimes("4,50"), 450);
  assert.equal(centimes("35"), 3500);
  for (const v of ["", "abc", "-3", "1,234", "1e3"]) assert.equal(centimes(v), null);
  assert.equal(reduction(1200, 400), 67);
});
test("créneau en heure de Paris, été et hiver", () => {
  assert.deepEqual(iso(creneauDuJour("18:30", "19:30", "FR", new Date("2026-07-01T10:00:00Z"))), ["2026-07-01T16:30:00.000Z", "2026-07-01T17:30:00.000Z"]);
  assert.deepEqual(iso(creneauDuJour("18:30", "19:30", "FR", new Date("2026-01-10T10:00:00Z"))), ["2026-01-10T17:30:00.000Z", "2026-01-10T18:30:00.000Z"]);
});
test("créneau à cheval sur minuit", () => {
  assert.deepEqual(iso(creneauDuJour("23:00", "00:30", "FR", new Date("2026-07-01T10:00:00Z"))), ["2026-07-01T21:00:00.000Z", "2026-07-01T22:30:00.000Z"]);
});
test("le jour retenu est celui du commerce, pas celui du serveur", () => {
  // 22h30 UTC = 0h30 le lendemain à Paris.
  assert.deepEqual(iso(creneauDuJour("12:00", "13:00", "FR", new Date("2026-07-01T22:30:00Z"))), ["2026-07-02T10:00:00.000Z", "2026-07-02T11:00:00.000Z"]);
});
test("créneaux refusés", () => {
  const ref = new Date("2026-07-01T18:00:00Z");
  assert.match(String(iso(creneauDuJour("17:00", "18:00", "FR", ref))), /déjà passée/);
  assert.match(String(iso(creneauDuJour("19:00", "18:00", "FR", ref))), /6 heures/);
});
test("début du mois local", () => assert.equal(debutDuMois(new Date("2026-06-30T22:30:00Z"), "FR").toISOString(), "2026-06-30T22:00:00.000Z"));
test("identifiants", () => {
  assert.ok(identifiantValide("73282932000074", "FR"));
  assert.ok(!identifiantValide("73282932000075", "FR"));
  assert.ok(identifiantValide("001234567000089", "MA"));
  assert.ok(!identifiantValide("00123", "MA"));
});
test("distances", () => {
  const km = distanceKm({ lat: 48.8566, lng: 2.3522 }, { lat: 45.764, lng: 4.8357 });
  assert.ok(km > 385 && km < 400);
  assert.equal(formatDistance(0.5), "500 m");
  assert.equal(formatDistance(2.34), "2,3 km");
});
