/** Words that look plural because they end in "s" and must not be stemmed. Matches server/src/ingredientName.ts. */
const NON_PLURALS = new Set([
  'asparagus',
  'couscous',
  'molasses',
  'hummus',
  'oats',
]);

/** Compare key: trim, collapse whitespace, case-fold, then fold a regular English plural. */
export function ingredientNameKey(name: string): string {
  const folded = name.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!folded || NON_PLURALS.has(folded)) {
    return folded;
  }
  if (folded.endsWith('ies') && folded.length > 4) {
    return `${folded.slice(0, -3)}y`;
  }
  if (folded.endsWith('oes') && folded.length > 4) {
    return folded.slice(0, -2);
  }
  if (/(?:s|x|z|ch|sh)es$/.test(folded) && folded.length > 4) {
    return folded.slice(0, -2);
  }
  if (folded.endsWith('s') && !folded.endsWith('ss') && folded.length > 3) {
    return folded.slice(0, -1);
  }
  return folded;
}

export function isBasicIngredient(name: string, basics: string[]): boolean {
  const key = ingredientNameKey(name);
  return basics.some((item) => ingredientNameKey(item) === key);
}
