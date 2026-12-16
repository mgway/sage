import type {RecipeIngredient} from '@/lib/types';
import {formatAmount} from '@/lib/units';

export function ingredientLine(ingredient: RecipeIngredient): string {
  const name = ingredient.name.trim();
  const quantity = ingredient.quantity?.trim() ?? '';
  const amount = Number(quantity);
  const singular = !quantity || (Number.isFinite(amount) && Math.abs(amount - 1) < 0.001);
  let line = `${formatAmount(ingredient.quantity, ingredient.unit)} ${name}`.trim();
  if (singular && ingredient.unit === 'PINCH') {
    line = `a pinch of ${name}`;
  } else if (singular && ingredient.unit === 'DASH') {
    line = `a dash of ${name}`;
  }
  return ingredient.note?.trim() ? `${line}, ${ingredient.note.trim()}` : line;
}
