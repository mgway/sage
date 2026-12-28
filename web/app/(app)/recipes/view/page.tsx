'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Clock, Pencil, Printer, Users} from 'lucide-react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {AddToGroceryDialog} from '@/components/AddToGroceryDialog';
import {GroceryCartPlusIcon} from '@/components/GroceryCartPlusIcon';
import {AddToMenuButton} from '@/components/AddToMenuButton';
import {RecipeImage} from '@/components/RecipeImage';
import {RecipeTags} from '@/components/RecipeTags';
import {Button} from '@/components/ui/button';
import {formatDuration} from '@/lib/duration';
import {MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, MENU_QUERY, RECIPE_QUERY} from '@/lib/graphqlDocuments';
import {ingredientLine} from '@/lib/ingredientLine';
import {recipeDisplayPhotos} from '@/lib/recipePhoto';
import {useSpace} from '@/lib/space';
import type {Recipe} from '@/lib/types';

export default function RecipeViewPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <RecipeViewContent />
    </Suspense>
  );
}

function RecipeViewContent() {
  const params = useSearchParams();
  const id = params.get('id');
  const {selectedSpaceId} = useSpace();
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [markGroceryAdded] = useMutation(MARK_MENU_RECIPES_GROCERY_ADDED_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: MENU_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });
  const {data, loading, error} = useQuery<{recipe: Recipe | null}>(RECIPE_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
  });
  const recipe = data?.recipe ?? null;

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

  const ingredients = [...recipe.ingredients].sort((left, right) => left.position - right.position);
  const groceryItems = ingredients.filter((ingredient) => !ingredient.section);
  const steps = [...recipe.steps].sort((left, right) => left.position - right.position);
  const sourceUrl = recipe.source ? parseSourceUrl(recipe.source) : null;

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
          <Button asChild variant="outline" className="hidden px-2.5 sm:inline-flex" aria-label="Print recipe" title="Print recipe">
            <Link href={`/recipes/print?id=${encodeURIComponent(recipe.id)}`}>
              <Printer className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
          <Button asChild className="px-2.5" aria-label="Edit recipe" title="Edit recipe">
            <Link href={`/recipes/edit?id=${encodeURIComponent(recipe.id)}`}>
              <Pencil className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
      <article className="bg-white px-5 py-8 shadow-sm sm:px-10 sm:py-12">
        <header className="flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-serif text-4xl tracking-tight text-slate-950 sm:text-5xl">{recipe.title}</h1>
              {recipe.draft ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Draft</span> : null}
            </div>
            {recipe.source ? (
              <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">
                {sourceUrl ? (
                  <a href={sourceUrl.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-slate-700">
                    {sourceUrl.domain}
                  </a>
                ) : (
                  recipe.source
                )}
              </p>
            ) : null}
          </div>
          <dl className="space-y-2 text-sm text-slate-700 sm:text-right">
            {recipe.servings ? (
              <div className="flex items-center gap-2 sm:justify-end">
                <Users className="h-4 w-4" aria-hidden />
                <dt className="sr-only">Servings</dt>
                <dd>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</dd>
              </div>
            ) : null}
            {recipe.prepMinutes ? <TimeFact label="Prep" minutes={recipe.prepMinutes} /> : null}
            {recipe.cookMinutes ? <TimeFact label="Cook" minutes={recipe.cookMinutes} /> : null}
          </dl>
        </header>
        <RecipePhotos recipe={recipe} />
        <div className="mt-8 grid items-start gap-8 md:grid-cols-2 md:gap-0">
          <section className="ingredient-panel rounded-3xl bg-slate-100 px-6 py-7 md:mr-8">
            <h2 className="text-center font-serif text-2xl tracking-wide">Ingredients</h2>
            {ingredients.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-500">No ingredients yet.</p>
            ) : (
              <ul className="mt-6 space-y-2.5 text-[15px] leading-6 text-slate-800">
                {ingredients.map((ingredient, index) => (
                  <li
                    key={ingredient.id}
                    className={ingredient.section ? `font-semibold ${index > 0 ? 'pt-3' : ''}` : undefined}
                  >
                    {ingredient.section ? ingredient.name : ingredientLine(ingredient)}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="md:border-l md:border-slate-200 md:pl-8 md:pr-2">
            <h2 className="text-center font-serif text-2xl tracking-wide">Directions</h2>
            {steps.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-500">No steps yet.</p>
            ) : (
              <ol className="mt-6 space-y-4 text-[15px] leading-7 text-slate-800">
                {steps.map((step, index) => (
                  <li key={step.id}>
                    <span className="font-medium">{index + 1}. </span>
                    {step.text}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
        {recipe.notes ? (
          <section className="mt-10">
            <h2 className="font-serif text-2xl tracking-wide">Notes</h2>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-600">{recipe.notes}</p>
          </section>
        ) : null}
        {recipe.tags.length > 0 ? (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate-500">Tags:</span>
            <RecipeTags tags={recipe.tags} />
          </div>
        ) : null}
      </article>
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

function parseSourceUrl(source: string): {href: string; domain: string} | null {
  const trimmed = source.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || !parsed.hostname) {
      return null;
    }
    return {
      href: parsed.toString(),
      domain: parsed.hostname.replace(/^www\./i, ''),
    };
  } catch {
    return null;
  }
}

function TimeFact({label, minutes}: {label: string; minutes: number}) {
  return (
    <div className="flex items-center gap-2 sm:justify-end">
      <Clock className="h-4 w-4" aria-hidden />
      <dt className="sr-only">{label}</dt>
      <dd>{formatDuration(minutes, 'long')} {label.toLowerCase()}</dd>
    </div>
  );
}

function RecipePhotos({recipe}: {recipe: Recipe}) {
  const photos = recipeDisplayPhotos(recipe.photos);
  const [selectedId, setSelectedId] = useState(photos[0]?.id ?? '');
  const selected = photos.find((photo) => photo.id === selectedId) ?? photos[0];
  if (!selected) {
    return null;
  }
  return (
    <div className="mt-8 space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={selected.url}
        alt=""
        className="max-h-[28rem] w-full rounded-3xl object-cover"
      />
      {photos.length > 1 ? (
        <div className="flex gap-2 overflow-x-auto">
          {photos.map((photo) => (
            <button
              key={photo.id}
              type="button"
              aria-label="Show photo"
              className={photo.id === selected.id ? 'rounded-lg ring-2 ring-sage-700' : 'rounded-lg opacity-70'}
              onClick={() => setSelectedId(photo.id)}
            >
              <RecipeImage
                src={photo.thumbnailUrl || photo.url}
                fallback={photo.url}
                alt=""
                className="h-16 w-24 rounded-lg object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

