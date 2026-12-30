'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Pencil, Trash2} from 'lucide-react';
import Link from 'next/link';
import {useState} from 'react';
import {BasicIngredients} from '@/components/BasicIngredients';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {CREATE_GROCERY_LIST_MUTATION, DELETE_GROCERY_LIST_MUTATION, GROCERY_LISTS_QUERY, RENAME_GROCERY_LIST_MUTATION} from '@/lib/graphqlDocuments';
import {groceryListPath} from '@/lib/appRoutes';
import {useSpace} from '@/lib/space';
import type {GroceryListSummary} from '@/lib/types';

export default function GroceryListsPage() {
  const {selectedSpaceId} = useSpace();
  const {data, loading, error} = useQuery<{groceryLists: GroceryListSummary[]}>(GROCERY_LISTS_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId,
  });
  const refetch = selectedSpaceId ? [{query: GROCERY_LISTS_QUERY, variables: {spaceId: selectedSpaceId}}] : [];
  const [createList] = useMutation(CREATE_GROCERY_LIST_MUTATION, {refetchQueries: refetch});
  const [renameList] = useMutation(RENAME_GROCERY_LIST_MUTATION, {refetchQueries: refetch});
  const [deleteList] = useMutation(DELETE_GROCERY_LIST_MUTATION, {refetchQueries: refetch});
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [renameTarget, setRenameTarget] = useState<GroceryListSummary | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<GroceryListSummary | null>(null);
  const lists = data?.groceryLists ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Grocery lists</h1>
        <Button type="button" onClick={() => { setName(''); setCreating(true); }}>New list</Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      {loading ? <p className="text-sm text-slate-500">Loading lists...</p> : null}
      <ul className="grid gap-3">
        {lists.map((list) => (
          <li key={list.id} className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 hover:bg-slate-50">
            <Link
              href={groceryListPath(list.id)}
              className="absolute inset-0 rounded-lg"
              aria-label={`Open ${list.name}`}
            />
            <span className="pointer-events-none relative font-medium">{list.name}</span>
            <div className="relative z-10 flex gap-1">
              <Button type="button" variant="ghost" size="sm" className="px-2" aria-label={`Rename ${list.name}`} onClick={() => { setRenameTarget(list); setRenameValue(list.name); }}>
                <Pencil className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label={`Delete ${list.name}`} onClick={() => setDeleteTarget(list)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {selectedSpaceId ? <BasicIngredients spaceId={selectedSpaceId} /> : null}
      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent>
          <DialogHeader><DialogTitle>New list</DialogTitle></DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (!selectedSpaceId || !name.trim()) {
                return;
              }
              void createList({variables: {spaceId: selectedSpaceId, name: name.trim()}});
              setCreating(false);
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="new-list">Name</Label>
              <Input id="new-list" value={name} onChange={(event) => setName(event.target.value)} placeholder="Costco" autoFocus />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreating(false)}>Cancel</Button>
              <Button type="submit" disabled={!name.trim()}>Create</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(renameTarget)} onOpenChange={(open) => { if (!open) setRenameTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Rename list</DialogTitle></DialogHeader>
          <Input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenameTarget(null)}>Cancel</Button>
            <Button
              type="button"
              onClick={() => {
                if (!selectedSpaceId || !renameTarget || !renameValue.trim()) {
                  return;
                }
                void renameList({variables: {spaceId: selectedSpaceId, listId: renameTarget.id, name: renameValue.trim()}});
                setRenameTarget(null);
              }}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete {deleteTarget?.name}?</DialogTitle></DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!selectedSpaceId || !deleteTarget) {
                  return;
                }
                void deleteList({variables: {spaceId: selectedSpaceId, listId: deleteTarget.id}});
                setDeleteTarget(null);
              }}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
