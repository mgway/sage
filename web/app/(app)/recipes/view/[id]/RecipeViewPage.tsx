'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Pencil, Printer, Share2} from 'lucide-react';
import Link from 'next/link';
import {useEffect, useState} from 'react';
import {AddToGroceryDialog} from '@/components/AddToGroceryDialog';
import {GroceryCartPlusIcon} from '@/components/GroceryCartPlusIcon';
import {AddToMenuButton} from '@/components/AddToMenuButton';
import {RecipeArticle} from '@/components/RecipeArticle';
import {Button} from '@/components/ui/button';
import {recipeEditPath, recipePrintPath, recipeSharePath} from '@/lib/appRoutes';
import {MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, MENU_QUERY, RECIPE_QUERY, SHARE_RECIPE_MUTATION} from '@/lib/graphqlDocuments';
import {useRouteId} from '@/lib/useRouteId';
import {useSpace} from '@/lib/space';
import type {Recipe} from '@/lib/types';

export default function RecipeViewPage() {
  const id = useRouteId('/recipes/view');
  const {selectedSpaceId} = useSpace();
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [markGroceryAdded] = useMutation(MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: MENU_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });
  const [shareRecipe, {loading: sharing}] = useMutation<{shareRecipe: {shareToken?: string | null}}>(SHARE_RECIPE_MUTATION);
  const {data, loading, error} = useQuery<{recipe: Recipe | null}>(RECIPE_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
  });
  const recipe = data?.recipe ?? null;

  useEffect(() => {
    if (!shareNotice) {
      return;
    }
    const timer = window.setTimeout(() => setShareNotice(null), 2000);
    return () => window.clearTimeout(timer);
  }, [shareNotice]);

  async function onShare() {
    if (!selectedSpaceId || !recipe) {
      return;
    }
    setShareNotice(null);
    try {
      const {data: shared} = await shareRecipe({variables: {spaceId: selectedSpaceId, id: recipe.id}});
      const token = shared?.shareRecipe.shareToken;
      if (!token) {
        throw new Error('Could not share the recipe');
      }
      const url = `${window.location.origin}${recipeSharePath(token)}`;
      const desktop = window.matchMedia('(min-width: 768px)').matches;
      if (!desktop && navigator.share) {
        await navigator.share({title: recipe.title, url});
      } else {
        await navigator.clipboard.writeText(url);
        setShareNotice('Share link copied');
      }
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') {
        return;
      }
      setShareNotice(caught instanceof Error ? caught.message : 'Could not share the recipe');
    }
  }

  if (!id) {
    return <p className="text-sm text-slate-500">Missing recipe.</p>;
  }
  if (loading && !recipe) {
    return <p className="text-sm text-slate-500">Loading recipe...</p>;
  }
  if (error) {
    return <p className="text-sm text-red-600">{error.message}</p>;
  }
  if (!recipe || !selectedSpaceId) {
    return <p className="text-sm text-slate-500">Recipe not found.</p>;
  }

  const groceryItems = [...recipe.ingredients]
    .sort((left, right) => left.position - right.position)
    .filter((ingredient) => !ingredient.section);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/recipes" className="text-sm text-slate-500 hover:underline">All recipes</Link>
        <div className="flex flex-wrap items-center gap-2">
          <AddToMenuButton spaceId={selectedSpaceId} recipeId={recipe.id} title={recipe.title} appearance="labeled" />
          <Button
            type="button"
            variant="outline"
            className="px-2.5"
            aria-label="Add to grocery list"
            title="Add to grocery list"
            disabled={groceryItems.length === 0}
            onClick={() => setGroceryOpen(true)}
          >
            <GroceryCartPlusIcon className="h-4 w-4" />
          </Button>
          <div className="relative">
            <Button
              type="button"
              variant="outline"
              className="px-2.5"
              aria-label="Share recipe"
              title="Share recipe"
              disabled={recipe.draft || sharing}
              onClick={() => void onShare()}
            >
              <Share2 className="h-4 w-4" />
            </Button>
            {shareNotice ? (
              <p
                role="status"
                className="absolute right-0 top-full z-20 mt-2 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-sm"
              >
                {shareNotice}
              </p>
            ) : null}
          </div>
          <Button asChild variant="outline" className="hidden px-2.5 sm:inline-flex" aria-label="Print recipe" title="Print recipe">
            <Link href={recipePrintPath(recipe.id)}>
              <Printer className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
          <Button asChild className="px-2.5" aria-label="Edit recipe" title="Edit recipe">
            <Link href={recipeEditPath(recipe.id)}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
      <RecipeArticle recipe={recipe} />
      <AddToGroceryDialog
        spaceId={selectedSpaceId}
        items={groceryItems}
        description={`Quantities are added as written${recipe.servings ? ` (serves ${recipe.servings})` : ''}. Preparation notes stay on the recipe. Basic ingredients start unchecked.`}
        open={groceryOpen}
        onOpenChange={setGroceryOpen}
        onAdded={() => markGroceryAdded({variables: {spaceId: selectedSpaceId, recipeIds: [recipe.id]}}).then(() => undefined)}
      />
    </div>
  );
}
