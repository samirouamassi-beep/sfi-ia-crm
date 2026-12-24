import test from "node:test";
import assert from "node:assert/strict";
import { cellule, montantCsv } from "../../src/lib/csv";

test("CSV : formules neutralisées, séparateurs protégés, montants à virgule", () => {
  assert.equal(cellule("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(cellule('A;"B"'), '"A;""B"""');
  assert.equal(montantCsv(-1205), "-12,05");
});
