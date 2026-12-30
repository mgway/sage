'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import type {ColumnDef} from '@tanstack/react-table';
import {LayoutGrid, Pencil, Table2, Tags, Trash2} from 'lucide-react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useEffect, useMemo, useState} from 'react';
import {AddToMenuButton} from '@/components/AddToMenuButton';
import {DataTable} from '@/components/DataTable';
import {NoPhoto} from '@/components/NoPhoto';
import {RecipeImage} from '@/components/RecipeImage';
import {RecipeTags} from '@/components/RecipeTags';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Input} from '@/components/ui/input';
import {formatDuration} from '@/lib/duration';
import {DELETE_RECIPE_MUTATION, RECIPES_QUERY} from '@/lib/graphqlDocuments';
import {recipeEditPath, recipeViewPath} from '@/lib/appRoutes';
import {useSpace} from '@/lib/space';
import type {RecipeSummary} from '@/lib/types';

const VIEW_KEY = 'sage.recipeListView';
const UNTAGGED = 'Untagged';

type ListView = 'cards' | 'byTag' | 'table';

export default function RecipesPage() {
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const {data, loading, error} = useQuery<{recipes: RecipeSummary[]}>(RECIPES_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId,
  });
  const [deleteRecipe] = useMutation(DELETE_RECIPE_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });
  const [view, setView] = useState<ListView>('cards');
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('');
  const [draftFilter, setDraftFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [deleteTarget, setDeleteTarget] = useState<RecipeSummary | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(VIEW_KEY);
    if (stored === 'cards' || stored === 'byTag' || stored === 'table') {
      setView(stored);
    }
  }, []);

  const recipes = data?.recipes ?? [];
  const tags = useMemo(() => {
    const found = new Set<string>();
    for (const recipe of recipes) {
      for (const recipeTag of recipe.tags) {
        found.add(recipeTag);
      }
    }
    return [...found].sort((left, right) => left.localeCompare(right));
  }, [recipes]);
  const filtered = recipes.filter((recipe) => {
    const matchesSearch = recipe.title.toLowerCase().includes(search.trim().toLowerCase());
    const matchesTag = !tag || recipe.tags.some((recipeTag) => recipeTag.toLowerCase() === tag.toLowerCase());
    const matchesDraft = draftFilter === 'all' || (draftFilter === 'draft' ? recipe.draft : !recipe.draft);
    return matchesSearch && matchesTag && matchesDraft;
  });
  const tagSections = useMemo(() => {
    const byTag = new Map<string, RecipeSummary[]>();
    const untagged: RecipeSummary[] = [];
    for (const recipe of filtered) {
      if (recipe.tags.length === 0) {
        untagged.push(recipe);
        continue;
      }
      for (const recipeTag of recipe.tags) {
        const list = byTag.get(recipeTag) ?? [];
        list.push(recipe);
        byTag.set(recipeTag, list);
      }
    }
    const sections = [...byTag.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([sectionTag, sectionRecipes]) => ({tag: sectionTag, recipes: sectionRecipes}));
    if (untagged.length > 0) {
      sections.push({tag: UNTAGGED, recipes: untagged});
    }
    return sections;
  }, [filtered]);

  const columns = useMemo<ColumnDef<RecipeSummary>[]>(() => [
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
        <div className="flex justify-end gap-2">
          {selectedSpaceId ? (
            <AddToMenuButton spaceId={selectedSpaceId} recipeId={row.original.id} title={row.original.title} appearance="inline" />
          ) : null}
          <Button asChild variant="outline" size="sm" className="px-2.5" aria-label={`Edit ${row.original.title}`} title="Edit">
            <Link href={recipeHref(row.original, true)}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="px-2.5"
            aria-label={`Delete ${row.original.title}`}
            title="Delete"
            onClick={() => setDeleteTarget(row.original)}
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      ),
    },
  ], [selectedSpaceId]);

  function recipeHref(recipe: RecipeSummary, edit = false): string {
    return edit || recipe.draft ? recipeEditPath(recipe.id) : recipeViewPath(recipe.id);
  }

  function chooseView(next: ListView) {
    setView(next);
    localStorage.setItem(VIEW_KEY, next);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Recipes</h1>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline">
            <Link href="/recipes/import">Import recipe</Link>
          </Button>
          <Button asChild>
            <Link href="/recipes/new">New recipe</Link>
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by title" className="max-w-sm" />
        <select
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm"
          value={tag}
          onChange={(event) => setTag(event.target.value)}
          aria-label="Filter by tag"
        >
          <option value="">All tags</option>
          {tags.map((recipeTag) => (
            <option key={recipeTag} value={recipeTag}>{recipeTag}</option>
          ))}
        </select>
        <select
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-base md:text-sm"
          value={draftFilter}
          onChange={(event) => setDraftFilter(event.target.value as 'all' | 'published' | 'draft')}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
        <div className="ml-auto flex gap-1">
          <Button type="button" variant={view === 'cards' ? 'default' : 'outline'} size="sm" onClick={() => chooseView('cards')} aria-label="Card view">
            <LayoutGrid className="h-4 w-4" />
          </Button>
          <Button type="button" variant={view === 'byTag' ? 'default' : 'outline'} size="sm" onClick={() => chooseView('byTag')} aria-label="Group by tag">
            <Tags className="h-4 w-4" />
          </Button>
          <Button type="button" variant={view === 'table' ? 'default' : 'outline'} size="sm" onClick={() => chooseView('table')} aria-label="Table view">
            <Table2 className="h-4 w-4" />
          </Button>
        </div>
      </div>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      {view === 'cards' ? (
        filtered.length === 0 ? (
          <p className="text-sm text-slate-500">{loading ? 'Loading recipes...' : 'No recipes yet.'}</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {filtered.map((recipe) => (
              <RecipeCard key={recipe.id} recipe={recipe} href={recipeHref(recipe)} spaceId={selectedSpaceId} />
            ))}
          </div>
        )
      ) : view === 'byTag' ? (
        filtered.length === 0 ? (
          <p className="text-sm text-slate-500">{loading ? 'Loading recipes...' : 'No recipes yet.'}</p>
        ) : (
          <div className="space-y-8">
            {tagSections.map((section) => (
              <section key={section.tag} className="space-y-3">
                <h2 className="text-lg font-semibold">{section.tag}</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                  {section.recipes.map((recipe) => (
                    <RecipeCard
                      key={`${section.tag}:${recipe.id}`}
                      recipe={recipe}
                      href={recipeHref(recipe)}
                      spaceId={selectedSpaceId}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )
      ) : (
        <DataTable
          columns={columns}
          data={filtered}
          showSearch={false}
          isLoading={loading}
          emptyMessage="No recipes yet."
          onRowClick={(recipe) => router.push(recipeHref(recipe))}
        />
      )}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete recipe</DialogTitle>
            <DialogDescription>
              {deleteTarget ? `Delete “${deleteTarget.title}”? Grocery lists that already include its ingredients stay as they are.` : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!selectedSpaceId || !deleteTarget) {
                  return;
                }
                void deleteRecipe({variables: {spaceId: selectedSpaceId, id: deleteTarget.id}});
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

function RecipeCard({
  recipe,
  href,
  spaceId,
}: {
  recipe: RecipeSummary;
  href: string;
  spaceId: string | null;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <Link href={href} className="block">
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
      {spaceId ? (
        <AddToMenuButton spaceId={spaceId} recipeId={recipe.id} title={recipe.title} appearance="overlay" />
      ) : null}
    </div>
  );
}
