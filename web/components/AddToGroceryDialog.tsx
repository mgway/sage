'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {useEffect, useState} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {ADD_GROCERY_ITEMS_MUTATION, BASIC_INGREDIENTS_QUERY, GROCERY_LISTS_QUERY, GROCERY_LIST_QUERY} from '@/lib/graphqlDocuments';
import {isBasicIngredient} from '@/lib/ingredientName';
import type {GroceryAddItem, GroceryListSummary} from '@/lib/types';
import {formatAmount} from '@/lib/units';

export function AddToGroceryDialog({
  spaceId,
  items,
  description,
  open,
  onOpenChange,
  onAdded,
}: {
  spaceId: string;
  items: GroceryAddItem[];
  description: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdded?: () => Promise<void> | void;
}) {
  const {data} = useQuery<{groceryLists: GroceryListSummary[]}>(GROCERY_LISTS_QUERY, {
    variables: {spaceId},
    skip: !open,
  });
  const {data: basicsData, loading: basicsLoading} = useQuery<{basicIngredients: string[]}>(BASIC_INGREDIENTS_QUERY, {
    variables: {spaceId},
    skip: !open,
  });
  const lists = data?.groceryLists ?? [];
  const basics = basicsData?.basicIngredients ?? [];
  const [listId, setListId] = useState('');
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [addItems, {loading}] = useMutation(ADD_GROCERY_ITEMS_MUTATION);

  useEffect(() => {
    if (!open) {
      setReady(false);
      return;
    }
    if (basicsLoading || ready) {
      return;
    }
    setSelected(Object.fromEntries(items.map((item) => [
      item.id,
      !isBasicIngredient(item.name, basics),
    ])));
    setReady(true);
  }, [open, basicsLoading, ready, basics, items]);

  const activeListId = listId || lists[0]?.id || '';
  const chosen = items.filter((item) => selected[item.id] !== false);

  function setAll(checked: boolean) {
    setReady(true);
    setSelected(Object.fromEntries(items.map((item) => [item.id, checked])));
  }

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
        items: chosen.map((item) => ({
          name: item.name,
          quantity: item.quantity ?? null,
          unit: item.unit ?? null,
        })),
      },
      refetchQueries: [{query: GROCERY_LIST_QUERY, variables: {spaceId, id: activeListId}}],
    });
    await onAdded?.();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add to grocery list</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAll(true)}>Check all</Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setAll(false)}>Uncheck all</Button>
          </div>
          {items.length === 0 ? <p className="text-sm text-slate-500">No ingredients to add.</p> : (
            <ul className="space-y-2">
              {items.map((item) => (
                <li key={item.id}>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 accent-sage-700"
                      checked={ready && selected[item.id] !== false}
                      disabled={!ready}
                      onChange={(event) => setSelected((current) => ({...current, [item.id]: event.target.checked}))}
                    />
                    <span>
                      <span className="font-medium">{formatAmount(item.quantity, item.unit) || item.name}</span>
                      {formatAmount(item.quantity, item.unit) ? ` ${item.name}` : ''}
                      {item.note ? <span className="text-slate-500"> · {item.note}</span> : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" disabled={loading || !ready || items.length === 0} onClick={() => void confirm()}>{loading ? 'Adding…' : 'Add items'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
