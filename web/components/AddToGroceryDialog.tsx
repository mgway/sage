'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {ADD_GROCERY_ITEMS_MUTATION, GROCERY_LISTS_QUERY, GROCERY_LIST_QUERY} from '@/lib/graphqlDocuments';
import type {GroceryListSummary, Recipe} from '@/lib/types';
import {formatAmount} from '@/lib/units';

export function AddToGroceryDialog({
  spaceId,
  recipe,
  open,
  onOpenChange,
}: {
  spaceId: string;
  recipe: Recipe;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {data} = useQuery<{groceryLists: GroceryListSummary[]}>(GROCERY_LISTS_QUERY, {
    variables: {spaceId},
    skip: !open,
  });
  const lists = data?.groceryLists ?? [];
  const [listId, setListId] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [addItems, {loading}] = useMutation(ADD_GROCERY_ITEMS_MUTATION);

  const activeListId = listId || lists[0]?.id || '';
  const chosen = recipe.ingredients.filter((ingredient) => selected[ingredient.id] !== false);

  async function confirm() {
    if (!activeListId) {
      setError('Create a grocery list first');
      return;
    }
    if (chosen.length === 0) {
      setError('Choose at least one ingredient');
      return;
    }
    setError(null);
    await addItems({
      variables: {
        spaceId,
        listId: activeListId,
        items: chosen.map((ingredient) => ({
          name: ingredient.name,
          quantity: ingredient.quantity ?? null,
          unit: ingredient.unit ?? null,
        })),
      },
      refetchQueries: [{query: GROCERY_LIST_QUERY, variables: {spaceId, id: activeListId}}],
    });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add to grocery list</DialogTitle>
          <DialogDescription>
            Quantities are added as written{recipe.servings ? ` (serves ${recipe.servings})` : ''}. Preparation notes stay on the recipe.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-medium">List</span>
            <select
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3"
              value={activeListId}
              onChange={(event) => setListId(event.target.value)}
            >
              {lists.map((list) => (
                <option key={list.id} value={list.id}>{list.name}</option>
              ))}
            </select>
          </label>
          <ul className="space-y-2">
            {recipe.ingredients.map((ingredient) => (
              <li key={ingredient.id}>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1 accent-sage-700"
                    checked={selected[ingredient.id] !== false}
                    onChange={(event) => setSelected((current) => ({...current, [ingredient.id]: event.target.checked}))}
                  />
                  <span>
                    <span className="font-medium">{formatAmount(ingredient.quantity, ingredient.unit) || ingredient.name}</span>
                    {formatAmount(ingredient.quantity, ingredient.unit) ? ` ${ingredient.name}` : ''}
                    {ingredient.note ? <span className="text-slate-500"> · {ingredient.note}</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={loading} onClick={() => void confirm()}>{loading ? 'Adding…' : 'Add items'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
