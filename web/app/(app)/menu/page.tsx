'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import type {ColumnDef} from '@tanstack/react-table';
import {LayoutGrid, Table2, Trash2} from 'lucide-react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {AddToGroceryDialog} from '@/components/AddToGroceryDialog';
import {DataTable} from '@/components/DataTable';
import {NoPhoto} from '@/components/NoPhoto';
import {RecipeImage} from '@/components/RecipeImage';
import {RecipeTags} from '@/components/RecipeTags';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {formatDuration} from '@/lib/duration';
import {CLEAR_MENU_MUTATION, MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, MENU_QUERY, REMOVE_RECIPE_FROM_MENU_MUTATION} from '@/lib/graphqlDocuments';
import {recipeEditPath, recipeViewPath} from '@/lib/appRoutes';
import {useSpace} from '@/lib/space';
import type {Menu, MenuRecipe} from '@/lib/types';

const VIEW_KEY = 'sage.menuListView';

export default function MenuPage() {
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const {data, loading, error} = useQuery<{menu: Menu}>(MENU_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId,
  });
  const refetch = selectedSpaceId ? [{query: MENU_QUERY, variables: {spaceId: selectedSpaceId}}] : [];
  const [removeRecipe] = useMutation(REMOVE_RECIPE_FROM_MENU_MUTATION, {refetchQueries: refetch});
  const [clearMenu, {loading: clearing}] = useMutation(CLEAR_MENU_MUTATION, {refetchQueries: refetch});
  const [markGroceryAdded] = useMutation(MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, {refetchQueries: refetch});
  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const recipes = data?.menu.recipes ?? [];
  const ingredients = data?.menu.ingredients ?? [];

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY);
    if (stored === 'cards' || stored === 'table') {
      setView(stored);
    }
  }, []);

  const columns = useMemo<ColumnDef<MenuRecipe>[]>(() => [
    {
      accessorKey: 'title',
      header: 'Title',
      cell: ({row}) => (
        <span className="inline-flex items-center gap-2">
          {row.original.title}
          {row.original.draft ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Draft</span> : null}
        </span>
      ),
    },
    {
      header: 'Tags',
      accessorFn: (row) => row.tags.join(', '),
      cell: ({row}) => (row.original.tags.length > 0 ? <RecipeTags tags={row.original.tags} /> : '—'),
    },
    {header: 'Prep', accessorFn: (row) => formatDuration(row.prepMinutes) || '—'},
    {header: 'Cook', accessorFn: (row) => formatDuration(row.cookMinutes) || '—'},
    {header: 'Servings', accessorFn: (row) => row.servings ?? '—'},
    {
      id: 'actions',
      header: '',
      cell: ({row}) => (
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="px-2 text-red-700 hover:text-red-800"
            aria-label={`Remove ${row.original.title} from the menu`}
            onClick={() => void dropRecipe(row.original.id)}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ], [selectedSpaceId]);

  async function dropRecipe(recipeId: string) {
    if (!selectedSpaceId) {
      return;
    }
    setActionError(null);
    try {
      await removeRecipe({variables: {spaceId: selectedSpaceId, recipeId}});
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : 'Could not update the menu');
    }
  }

  function recipeHref(recipe: MenuRecipe): string {
    return recipe.draft ? recipeEditPath(recipe.id) : recipeViewPath(recipe.id);
  }

  function chooseView(next: 'cards' | 'table') {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Menu</h1>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={ingredients.length === 0} onClick={() => setGroceryOpen(true)}>
            Add all to grocery list
          </Button>
          <Button type="button" variant="outline" disabled={recipes.length === 0} onClick={() => setConfirmClear(true)}>
            Clear menu
          </Button>
        </div>
      </div>
      <div className="flex justify-end gap-1">
        <Button type="button" variant={view === 'cards' ? 'default' : 'outline'} size="sm" onClick={() => chooseView('cards')} aria-label="Card view">
          <LayoutGrid className="h-4 w-4" />
        </Button>
        <Button type="button" variant={view === 'table' ? 'default' : 'outline'} size="sm" onClick={() => chooseView('table')} aria-label="Table view">
          <Table2 className="h-4 w-4" />
        </Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      {actionError ? <p className="text-sm text-red-600">{actionError}</p> : null}
      {view === 'cards' ? (
        recipes.length === 0 ? (
          <p className="text-sm text-slate-500">{loading ? 'Loading menu...' : 'Nothing on the menu yet.'}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {recipes.map((recipe) => (
              <div key={recipe.id} className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <Link href={recipeHref(recipe)} className="block">
                  {recipe.coverPhotoUrl ? (
                    <RecipeImage
                      src={recipe.coverThumbnailUrl || recipe.coverPhotoUrl}
                      fallback={recipe.coverPhotoUrl}
                      alt=""
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <NoPhoto />
                  )}
                  <div className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-medium">{recipe.title}</h2>
                      {recipe.draft ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Draft</span> : null}
                    </div>
                    {recipe.tags.length > 0 ? <RecipeTags tags={recipe.tags} /> : <p className="text-sm text-slate-500">No tags</p>}
                  </div>
                </Link>
                <button
                  type="button"
                  className="absolute right-2 top-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-red-700 shadow-sm hover:bg-white"
                  aria-label={`Remove ${recipe.title} from the menu`}
                  onClick={() => void dropRecipe(recipe.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={recipes}
          showSearch={false}
          isLoading={loading}
          emptyMessage="Nothing on the menu yet."
          onRowClick={(recipe) => router.push(recipeHref(recipe))}
        />
      )}
      {selectedSpaceId ? (
        <AddToGroceryDialog
          spaceId={selectedSpaceId}
          items={ingredients}
          description="Matching ingredients from recipes that have not been added yet are combined. Quantities are added as written. Preparation notes stay on the recipes. Basic ingredients start unchecked."
          open={groceryOpen}
          onOpenChange={setGroceryOpen}
          onAdded={() => markGroceryAdded({variables: {spaceId: selectedSpaceId, recipeIds: recipes.map((recipe) => recipe.id)}}).then(() => undefined)}
        />
      ) : null}
      <Dialog open={confirmClear} onOpenChange={setConfirmClear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clear menu</DialogTitle>
            <DialogDescription>Remove every recipe from the menu? The recipes themselves stay saved.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmClear(false)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              disabled={clearing || !selectedSpaceId}
              onClick={() => {
                if (!selectedSpaceId) {
                  return;
                }
                setActionError(null);
                void clearMenu({variables: {spaceId: selectedSpaceId}})
                  .then(() => setConfirmClear(false))
                  .catch((caught: unknown) => {
                    setActionError(caught instanceof Error ? caught.message : 'Could not clear the menu');
                  });
              }}
            >
              {clearing ? 'Clearing…' : 'Clear menu'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
