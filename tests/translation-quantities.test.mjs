import assert from "node:assert/strict";
import test from "node:test";
import { prepareTranslationCopies, parseTranslationQuantity, translationLineCents } from "../lib/translation-quantities.ts";

const english = {documentTypeId: 1, languageId: 1, languageName: "English", documentName: "Birth Certificate - English", price: "1500.00"};
const german = {documentTypeId: 1, languageId: 2, languageName: "German", documentName: "Birth Certificate - German", price: "2000.00"};

test("mixed quantities preserve configured rates and make independent ordered rows", () => {
  const rows = [...prepareTranslationCopies(english, 2, 0), ...prepareTranslationCopies(german, 1, 2)];
  assert.deepEqual(rows.map(x => [x.languageId, x.finalAmount, x.sortOrder]), [[1, "1500.00", 0], [1, "1500.00", 1], [2, "2000.00", 2]]);
  assert.equal(new Set(rows.map(x => x.documentName)).size, 3);
  assert.ok(rows.every(x => x.discountAmount === "0.00"));
  assert.equal(rows.reduce((sum, row) => sum + translationLineCents(row.finalAmount, 1), 0), 500000);
});

test("all three documents translated to both languages make six items", () => {
  const rows = [...prepareTranslationCopies(english, "3", 0), ...prepareTranslationCopies(german, 3, 3)];
  assert.equal(rows.length, 6);
  assert.equal(translationLineCents(english.price, 3) + translationLineCents(german.price, 3), 1050000);
});

test("omitted quantity preserves the legacy name and rate", () => {
  const [row] = prepareTranslationCopies(english, undefined, 0);
  assert.equal(row.documentName, english.documentName);
  assert.equal(row.baseAmount, english.price);
});

test("invalid quantities and cumulative quantities over the limit are rejected", () => {
  for (const input of [0, -1, 1.5, "1e2", "", "3.0", null, true, 51]) {
    assert.equal(parseTranslationQuantity(input), null);
    assert.throws(() => prepareTranslationCopies(english, input, 0), /INVALID_TRANSLATION_QUANTITY/);
  }
  assert.throws(() => prepareTranslationCopies(german, 2, 49), /TOO_MANY_TRANSLATIONS/);
  assert.equal(prepareTranslationCopies(german, 1, 49).length, 1);
});
