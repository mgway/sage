'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Check} from 'lucide-react';
import {useState} from 'react';
import {MenuUtensilsPlusIcon} from '@/components/MenuUtensilsPlusIcon';
import {Button} from '@/components/ui/button';
import {ADD_RECIPE_TO_MENU_MUTATION, MENU_QUERY} from '@/lib/graphqlDocuments';
import type {Menu} from '@/lib/types';
import {cn} from '@/lib/utils';

export function AddToMenuButton({
  spaceId,
  recipeId,
  title,
  appearance,
}: {
  spaceId: string;
  recipeId: string;
  title: string;
  appearance: 'overlay' | 'inline' | 'labeled';
}) {
  const {data} = useQuery<{menu: Menu}>(MENU_QUERY, {variables: {spaceId}});
  const onMenu = (data?.menu.recipes ?? []).some((recipe) => recipe.id === recipeId);
  const [addRecipe, {loading}] = useMutation(ADD_RECIPE_TO_MENU_MUTATION, {
    refetchQueries: [{query: MENU_QUERY, variables: {spaceId}}],
  });
  const [error, setError] = useState<string | null>(null);

  async function add() {
    if (onMenu || loading) {
      return;
    }
    setError(null);
    try {
      await addRecipe({variables: {spaceId, recipeId}});
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not add to the menu');
    }
  }

  const label = onMenu ? `${title} is on the menu` : `Add ${title} to menu`;

  if (appearance === 'labeled') {
    return (
      <span className="inline-flex flex-col items-end gap-1">
        <Button
          type="button"
          variant="outline"
          className="px-2.5"
          aria-label={label}
          title={error ?? label}
          disabled={onMenu || loading}
          onClick={() => void add()}
        >
          {onMenu ? <Check className="h-4 w-4" aria-hidden /> : <MenuUtensilsPlusIcon className="h-4 w-4" />}
        </Button>
        {error ? <span className="text-xs text-red-600">{error}</span> : null}
      </span>
    );
  }

  if (appearance === 'inline') {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="px-2.5"
        aria-label={label}
        title={error ?? label}
        disabled={onMenu || loading}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void add();
        }}
      >
        {onMenu ? <Check className="h-4 w-4" aria-hidden /> : <MenuUtensilsPlusIcon className="h-4 w-4" />}
      </Button>
    );
  }

  return (
    <button
      type="button"
      className={cn(
        'absolute right-2 top-2 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full shadow-sm disabled:cursor-default',
        onMenu ? 'bg-sage-700 text-white' : 'bg-white/95 text-[#1c1814] hover:bg-white',
      )}
      aria-label={label}
      title={error ?? label}
      disabled={onMenu || loading}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void add();
      }}
    >
      {onMenu ? <Check className="h-4 w-4" /> : <MenuUtensilsPlusIcon className="h-4 w-4" />}
    </button>
  );
}
