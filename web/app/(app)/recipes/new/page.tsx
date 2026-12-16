'use client';

import {useMutation} from '@apollo/client/react';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {RecipeForm} from '@/components/forms/RecipeForm';
import {CREATE_RECIPE_MUTATION, RECIPES_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {RecipeWriteInput} from '@/lib/types';

export default function NewRecipePage() {
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const [error, setError] = useState<string | null>(null);
  const [createRecipe, {loading}] = useMutation<{createRecipe: {id: string}}>(CREATE_RECIPE_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });

  async function onSubmit(input: RecipeWriteInput) {
    if (!selectedSpaceId) {
      return;
    }
    setError(null);
    try {
      const {data} = await createRecipe({variables: {spaceId: selectedSpaceId, input: {...input, draft: false}}});
      const id = data?.createRecipe.id;
      if (id) {
        router.push(`/recipes/edit?id=${encodeURIComponent(id)}`);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not create the recipe');
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">New recipe</h1>
        <p className="text-sm text-slate-500">After you create it, you can add photos on the next screen.</p>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <RecipeForm submitting={loading} onSubmit={onSubmit} />
    </div>
  );
}
