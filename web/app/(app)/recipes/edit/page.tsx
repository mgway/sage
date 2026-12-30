'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Loader2} from 'lucide-react';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect, useRef, useState} from 'react';
import {RecipePhotoSection} from '@/components/RecipePhotoSection';
import {RecipeForm} from '@/components/forms/RecipeForm';
import {Button} from '@/components/ui/button';
import {DELETE_RECIPE_MUTATION, MODIFY_RECIPE_MUTATION, RECIPE_QUERY, RECIPES_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {Recipe, RecipeWriteInput} from '@/lib/types';

export default function EditRecipePage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <EditRecipeContent />
    </Suspense>
  );
}

function EditRecipeContent() {
  const params = useSearchParams();
  const id = params.get('id');
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const [error, setError] = useState<string | null>(null);
  const [formGeneration, setFormGeneration] = useState(0);
  const previousStatus = useRef<string | null | undefined>(undefined);
  const {data, loading, error: loadError, startPolling, stopPolling} = useQuery<{recipe: Recipe | null}>(RECIPE_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
  });
  const recipe = data?.recipe ?? null;
  const reading = recipe?.importStatus === 'PENDING' || recipe?.importStatus === 'RUNNING';
  const refetch = selectedSpaceId
    ? [
        {query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}},
        {query: RECIPE_QUERY, variables: {spaceId: selectedSpaceId, id}},
      ]
    : [];
  const [modifyRecipe, {loading: saving}] = useMutation(MODIFY_RECIPE_MUTATION, {refetchQueries: refetch});
  const [deleteRecipe] = useMutation(DELETE_RECIPE_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });

  useEffect(() => {
    if (reading) {
      startPolling(2000);
    } else {
      stopPolling();
    }
    return () => stopPolling();
  }, [reading, startPolling, stopPolling]);

  useEffect(() => {
    const status = recipe?.importStatus;
    const wasReading = previousStatus.current === 'PENDING' || previousStatus.current === 'RUNNING';
    const finished = status === 'SUCCEEDED' || status === 'FAILED';
    if (wasReading && finished) {
      setFormGeneration((generation) => generation + 1);
    }
    previousStatus.current = status;
  }, [recipe?.importStatus]);

  async function onSubmit(input: RecipeWriteInput) {
    if (!selectedSpaceId || !id) {
      return;
    }
    setError(null);
    try {
      await modifyRecipe({variables: {spaceId: selectedSpaceId, id, input}});
      router.push('/recipes');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the recipe');
    }
  }

  async function discard() {
    if (!selectedSpaceId || !id) {
      return;
    }
    await deleteRecipe({variables: {spaceId: selectedSpaceId, id}});
    router.push('/recipes');
  }

  if (!id) {
    return <p className="text-sm text-slate-500">Missing recipe.</p>;
  }
  if (loading && !recipe) {
    return <p className="text-sm text-slate-500">Loading recipe...</p>;
  }
  if (loadError) {
    return <p className="text-sm text-red-600">{loadError.message}</p>;
  }
  if (!recipe || !selectedSpaceId) {
    return <p className="text-sm text-slate-500">Recipe not found.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{recipe.draft ? 'Draft recipe' : 'Edit recipe'}</h1>
          {recipe.importStatus === 'FAILED' && recipe.importError ? (
            <p className="text-sm text-red-600">{recipe.importError} You can fill the recipe in by hand.</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" form="recipe-form" data-action="publish" disabled={reading || saving}>
            {recipe.draft ? 'Save recipe' : 'Save'}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(recipe.draft ? '/recipes' : `/recipes/view?id=${encodeURIComponent(recipe.id)}`)}
          >
            Cancel
          </Button>
        </div>
      </div>
      {reading ? (
        <div
          role="status"
          aria-live="polite"
          className="sticky top-16 z-20 flex items-start gap-3 rounded-xl border border-sage-400 bg-white px-4 py-4 shadow-sm"
        >
          <Loader2 className="mt-0.5 h-6 w-6 shrink-0 animate-spin text-sage-700" aria-hidden />
          <div>
            <p className="font-medium text-slate-950">Reading the recipe…</p>
            <p className="mt-1 text-sm text-slate-600">
              Ingredients, steps, and other details will appear here when reading finishes.
            </p>
          </div>
        </div>
      ) : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <div className={reading ? 'pointer-events-none opacity-60' : undefined} aria-busy={reading}>
        <RecipeForm
          key={`${recipe.id}-${formGeneration}`}
          initialValue={recipe}
          draft={recipe.draft}
          disabled={reading}
          submitting={saving}
          onSubmit={onSubmit}
          onDiscard={recipe.draft ? discard : undefined}
        />
      </div>
      <RecipePhotoSection spaceId={selectedSpaceId} recipeId={recipe.id} photos={recipe.photos} />
    </div>
  );
}
