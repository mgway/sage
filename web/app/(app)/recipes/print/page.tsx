'use client';

import {useQuery} from '@apollo/client/react';
import Link from 'next/link';
import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense} from 'react';
import {Button} from '@/components/ui/button';
import {RECIPE_QUERY} from '@/lib/graphqlDocuments';
import {ingredientLine} from '@/lib/ingredientLine';
import {useSpace} from '@/lib/space';
import type {Recipe} from '@/lib/types';
import {cn} from '@/lib/utils';

type PrintSize = 'letter' | 'card';

export default function RecipePrintPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <RecipePrintContent />
    </Suspense>
  );
}

function RecipePrintContent() {
  const params = useSearchParams();
  const router = useRouter();
  const id = params.get('id');
  const size: PrintSize = params.get('size') === 'card' ? 'card' : 'letter';
  const {selectedSpaceId} = useSpace();
  const {data, loading, error} = useQuery<{recipe: Recipe | null}>(RECIPE_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
  });
  const recipe = data?.recipe ?? null;

  function chooseSize(next: PrintSize) {
    if (!id) {
      return;
    }
    router.replace(`/recipes/print?id=${encodeURIComponent(id)}&size=${next}`);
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
  if (!recipe) {
    return <p className="text-sm text-slate-500">Recipe not found.</p>;
  }

  const ingredients = [...recipe.ingredients].sort((left, right) => left.position - right.position);
  const steps = [...recipe.steps].sort((left, right) => left.position - right.position);
  const photo = [...recipe.photos].sort((left, right) => left.position - right.position)[0];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`/recipes/view?id=${encodeURIComponent(recipe.id)}`} className="text-sm text-slate-500 hover:underline">Back to recipe</Link>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5" role="group" aria-label="Page size">
            <button
              type="button"
              className={cn('rounded px-3 py-1.5 text-sm', size === 'letter' ? 'bg-white font-medium text-slate-950 shadow-sm' : 'text-slate-600')}
              aria-pressed={size === 'letter'}
              onClick={() => chooseSize('letter')}
            >
              Letter
            </button>
            <button
              type="button"
              className={cn('rounded px-3 py-1.5 text-sm', size === 'card' ? 'bg-white font-medium text-slate-950 shadow-sm' : 'text-slate-600')}
              aria-pressed={size === 'card'}
              onClick={() => chooseSize('card')}
            >
              4×6 card
            </button>
          </div>
          <Button type="button" size="sm" onClick={() => window.print()}>Print</Button>
        </div>
      </div>
      <article
        className={size === 'card'
          ? 'recipe-print-card mx-auto flex h-[4in] w-[6in] flex-col overflow-hidden p-3 text-[11px] leading-snug'
          : 'recipe-print-letter mx-auto max-w-5xl bg-white px-5 py-8 shadow-sm sm:px-10 sm:py-12'}
      >
        <header className={size === 'card' ? 'border-b border-slate-200 pb-2' : 'border-b border-slate-200 pb-6'}>
          <h1 className={size === 'card' ? 'font-serif text-lg leading-tight' : 'font-serif text-4xl tracking-tight sm:text-5xl'}>{recipe.title}</h1>
          <p className={size === 'card' ? 'mt-1 text-[10px] text-slate-600' : 'mt-3 text-sm text-slate-700'}>
            {[
              recipe.servings ? `${recipe.servings} ${recipe.servings === 1 ? 'serving' : 'servings'}` : '',
              recipe.prepMinutes ? `${recipe.prepMinutes} min prep` : '',
              recipe.cookMinutes ? `${recipe.cookMinutes} min cook` : '',
              recipe.source ?? '',
            ].filter(Boolean).join(' · ')}
          </p>
        </header>
        {size === 'letter' && photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt="" className="mt-8 max-h-[28rem] w-full rounded-3xl object-cover" />
        ) : null}
        <div className={size === 'card' ? 'mt-2 grid min-h-0 flex-1 grid-cols-2 gap-2' : 'mt-8 grid items-start gap-8 md:grid-cols-2 md:gap-0'}>
          <section className={size === 'card' ? 'min-w-0' : 'ingredient-panel rounded-3xl bg-slate-100 px-6 py-7 md:mr-8'}>
            <h2 className={size === 'card' ? 'font-serif text-sm' : 'text-center font-serif text-2xl tracking-wide'}>Ingredients</h2>
            <ul className={size === 'card' ? 'mt-1 space-y-1' : 'mt-6 space-y-2.5 text-[15px] leading-6'}>
              {ingredients.map((ingredient, index) => (
                <li
                  key={ingredient.id}
                  className={ingredient.section
                    ? size === 'card'
                      ? `font-semibold ${index > 0 ? 'pt-1' : ''}`
                      : `font-semibold ${index > 0 ? 'pt-3' : ''}`
                    : undefined}
                >
                  {ingredient.section ? ingredient.name : ingredientLine(ingredient)}
                </li>
              ))}
            </ul>
          </section>
          <section className={size === 'card' ? 'min-w-0' : 'md:border-l md:border-slate-200 md:pl-8 md:pr-2'}>
            <h2 className={size === 'card' ? 'font-serif text-sm' : 'text-center font-serif text-2xl tracking-wide'}>Directions</h2>
            <ol className={size === 'card' ? 'mt-1 space-y-1' : 'mt-6 space-y-4 text-[15px] leading-7'}>
              {steps.map((step, index) => (
                <li key={step.id}>
                  <span className="font-medium">{index + 1}. </span>
                  {step.text}
                </li>
              ))}
            </ol>
          </section>
        </div>
        {recipe.notes ? (
          <p className={size === 'card' ? 'mt-2 whitespace-pre-wrap text-[10px] text-slate-600' : 'mt-10 whitespace-pre-wrap text-sm leading-6 text-slate-600'}>{recipe.notes}</p>
        ) : null}
      </article>
    </div>
  );
}
