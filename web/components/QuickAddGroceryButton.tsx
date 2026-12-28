'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {GroceryCartPlusIcon} from '@/components/GroceryCartPlusIcon';
import {usePathname, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useState, type FormEvent} from 'react';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {ADD_GROCERY_ITEMS_MUTATION, GROCERY_LISTS_QUERY, GROCERY_LIST_QUERY} from '@/lib/graphqlDocuments';
import {ingredientNameKey} from '@/lib/ingredientName';
import {useSpace} from '@/lib/space';
import type {GroceryList, GroceryListSummary} from '@/lib/types';

export function QuickAddGroceryButton() {
  return (
    <Suspense fallback={null}>
      <QuickAddGroceryInner />
    </Suspense>
  );
}

function QuickAddGroceryInner() {
  const {selectedSpaceId} = useSpace();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [listId, setListId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [duplicateWarnedKey, setDuplicateWarnedKey] = useState<string | null>(null);

  const {data: listsData} = useQuery<{groceryLists: GroceryListSummary[]}>(GROCERY_LISTS_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId || !open,
  });
  const lists = listsData?.groceryLists ?? [];

  const onListPage = (pathname.replace(/\/+$/, '') || '/') === '/grocery/list';
  const routeListId = onListPage ? searchParams.get('id') : null;
  const activeListId = listId || (routeListId && lists.some((list) => list.id === routeListId) ? routeListId : '') || lists[0]?.id || '';

  const {data: listData, loading: listLoading} = useQuery<{groceryList: GroceryList | null}>(GROCERY_LIST_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: activeListId},
    skip: !selectedSpaceId || !open || !activeListId,
    fetchPolicy: 'cache-and-network',
  });

  const [addItems, {loading: adding}] = useMutation(ADD_GROCERY_ITEMS_MUTATION);

  useEffect(() => {
    if (!open) {
      setName('');
      setListId('');
      setError(null);
      setDuplicateWarnedKey(null);
    }
  }, [open]);

  if (!selectedSpaceId) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSpaceId) {
      return;
    }
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) {
      setError('Item name is required');
      return;
    }
    if (!activeListId) {
      setError('Create a grocery list first');
      return;
    }

    const nameKey = ingredientNameKey(trimmed);
    const warnKey = `${activeListId}:${nameKey}`;
    const existingItems = listData?.groceryList?.items ?? [];
    const alreadyOnList = existingItems.some((item) => !item.checked && ingredientNameKey(item.name) === nameKey);

    if (alreadyOnList && duplicateWarnedKey !== warnKey) {
      setDuplicateWarnedKey(warnKey);
      setError(`“${trimmed}” is already on this list. Click Add again to add it anyway.`);
      return;
    }

    setError(null);
    await addItems({
      variables: {
        spaceId: selectedSpaceId,
        listId: activeListId,
        items: [{name: trimmed, quantity: null, unit: null, note: null}],
        merge: alreadyOnList ? false : true,
      },
      refetchQueries: [{query: GROCERY_LIST_QUERY, variables: {spaceId: selectedSpaceId, id: activeListId}}],
    });
    setOpen(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="px-2"
        aria-label="Add item to grocery list"
        title="Add item to grocery list"
        onClick={() => setOpen(true)}
      >
        <GroceryCartPlusIcon className="h-5 w-5" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add to grocery list</DialogTitle>
          </DialogHeader>
          <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="quick-grocery-item">Item</Label>
              <Input
                id="quick-grocery-item"
                autoFocus
                value={name}
                disabled={adding}
                placeholder="Milk"
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                  setDuplicateWarnedKey(null);
                }}
              />
            </div>
            <label className="block space-y-2 text-sm">
              <span className="font-medium">List</span>
              <select
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm"
                value={activeListId}
                disabled={adding || lists.length === 0}
                onChange={(event) => {
                  setListId(event.target.value);
                  setError(null);
                  setDuplicateWarnedKey(null);
                }}
              >
                {lists.length === 0 ? (
                  <option value="">No grocery lists</option>
                ) : (
                  lists.map((list) => (
                    <option key={list.id} value={list.id}>{list.name}</option>
                  ))
                )}
              </select>
            </label>
            {error ? <p className="text-sm text-amber-700 dark:text-amber-400">{error}</p> : null}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={adding || (listLoading && !listData) || lists.length === 0}>
                {adding ? 'Adding…' : 'Add'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
