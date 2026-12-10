export const MAX_TRANSLATIONS_PER_JOB = 50;

export function parseTranslationQuantity(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (typeof value === "string" && !/^\d+$/.test(value.trim())) return null;
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity >= 1 &&
    quantity <= MAX_TRANSLATIONS_PER_JOB ? quantity : null;
}

export function translationLineCents(unitPrice: string, quantity: number) {
  return Math.round(Number(unitPrice) * 100) * quantity;
}

export function prepareTranslationCopies(
  line: { documentTypeId: number; languageId: number; languageName: string;
    documentName: string; price: string },
  rawQuantity: unknown,
  position: number,
) {
  // Older clients sent no quantity; one translation remains the default.
  const quantity = rawQuantity === undefined ? 1 : parseTranslationQuantity(rawQuantity);
  if (quantity === null) throw new Error("INVALID_TRANSLATION_QUANTITY");
  if (position + quantity > MAX_TRANSLATIONS_PER_JOB) {
    throw new Error("TOO_MANY_TRANSLATIONS");
  }

  return Array.from({ length: quantity }, (_, index) => ({
    documentTypeId: line.documentTypeId,
    languageId: line.languageId,
    languageName: line.languageName,
    documentName: quantity === 1 ? line.documentName :
      line.documentName + " (" + (index + 1) + "/" + quantity + ")",
    baseAmount: line.price,
    discountAmount: "0.00",
    finalAmount: line.price,
    sortOrder: position + index,
  }));
}
