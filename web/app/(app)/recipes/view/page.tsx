'use client';

import {useQuery} from '@apollo/client/react';
import {Clock, Users} from 'lucide-react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {AddToGroceryDialog} from '@/components/AddToGroceryDialog';
import {Button} from '@/components/ui/button';
import {RECIPE_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {Recipe, RecipeIngredient} from '@/lib/types';
import {formatAmount} from '@/lib/units';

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
  const steps = [...recipe.steps].sort((left, right) => left.position - right.position);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/recipes" className="text-sm text-slate-500 hover:underline">All recipes</Link>
        <div className="flex gap-2">
          <Button type="button" variant="outline" disabled={ingredients.length === 0} onClick={() => setGroceryOpen(true)}>
            Add to grocery list
          </Button>
          <Button asChild>
            <Link href={`/recipes/edit?id=${encodeURIComponent(recipe.id)}`}>Edit</Link>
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
              <p className="mt-3 text-xs font-medium uppercase tracking-[0.18em] text-slate-500">{recipe.source}</p>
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
          <section className="rounded-3xl bg-slate-100 px-6 py-7 md:mr-8">
            <h2 className="text-center font-serif text-2xl tracking-wide">Ingredients</h2>
            {ingredients.length === 0 ? (
              <p className="mt-6 text-center text-sm text-slate-500">No ingredients yet.</p>
            ) : (
              <ul className="mt-6 space-y-2.5 text-[15px] leading-6 text-slate-800">
                {ingredients.map((ingredient) => (
                  <li key={ingredient.id}>{ingredientLine(ingredient)}</li>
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
        {recipe.notes ? <p className="mt-10 whitespace-pre-wrap text-sm leading-6 text-slate-600">{recipe.notes}</p> : null}
        {recipe.tags.length > 0 ? (
          <p className="mt-6 text-sm text-slate-500">{recipe.tags.join(' · ')}</p>
        ) : null}
      </article>
      <AddToGroceryDialog spaceId={selectedSpaceId} recipe={recipe} open={groceryOpen} onOpenChange={setGroceryOpen} />
    </div>
  );
}

function TimeFact({label, minutes}: {label: string; minutes: number}) {
  const unit = minutes === 1 ? 'minute' : 'minutes';
  return (
    <div className="flex items-center gap-2 sm:justify-end">
      <Clock className="h-4 w-4" aria-hidden />
      <dt className="sr-only">{label}</dt>
      <dd>{minutes} {unit} {label.toLowerCase()}</dd>
    </div>
  );
}

function RecipePhotos({recipe}: {recipe: Recipe}) {
  const photos = [...recipe.photos].sort((left, right) => left.position - right.position);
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
              className={photo.id === selected.id ? 'rounded-lg ring-2 ring-slate-900' : 'rounded-lg opacity-70'}
              onClick={() => setSelectedId(photo.id)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.thumbnailUrl || photo.url} alt="" className="h-16 w-24 rounded-lg object-cover" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ingredientLine(ingredient: RecipeIngredient): string {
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
