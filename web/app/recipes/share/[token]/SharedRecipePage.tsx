'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {OptionalAppChrome} from '@/components/OptionalAppChrome';
import {RecipeArticle} from '@/components/RecipeArticle';
import {Button} from '@/components/ui/button';
import {recipeViewPath} from '@/lib/appRoutes';
import {COPY_SHARED_RECIPE_MUTATION, RECIPES_QUERY, SHARED_RECIPE_QUERY} from '@/lib/graphqlDocuments';
import {useRouteId} from '@/lib/useRouteId';
import {useSpace} from '@/lib/space';
import type {Recipe} from '@/lib/types';

export default function SharedRecipePage() {
  return (
    <OptionalAppChrome>
      {({signedIn}) => <SharedRecipeContent signedIn={signedIn} />}
    </OptionalAppChrome>
  );
}

function SharedRecipeContent({signedIn}: {signedIn: boolean}) {
  const token = useRouteId('/recipes/share');
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const [copyError, setCopyError] = useState<string | null>(null);
  const {data, loading, error} = useQuery<{sharedRecipe: Recipe | null}>(SHARED_RECIPE_QUERY, {
    variables: {token: token ?? ''},
    skip: !token,
  });
  const [copySharedRecipe, {loading: copying}] = useMutation<{copySharedRecipe: {id: string}}>(COPY_SHARED_RECIPE_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });
  const recipe = data?.sharedRecipe ?? null;

  async function onCopy() {
    if (!token || !selectedSpaceId) {
      return;
    }
    setCopyError(null);
    try {
      const {data: copied} = await copySharedRecipe({variables: {token, spaceId: selectedSpaceId}});
      const id = copied?.copySharedRecipe.id;
      if (!id) {
        throw new Error('Could not copy the recipe');
      }
      router.push(recipeViewPath(id));
    } catch (caught) {
      setCopyError(caught instanceof Error ? caught.message : 'Could not copy the recipe');
    }
  }

  if (!token) {
    return <SharePageFrame signedIn={signedIn}><p className="text-sm text-slate-500">Missing recipe.</p></SharePageFrame>;
  }
  if (loading && !recipe) {
    return <SharePageFrame signedIn={signedIn}><p className="text-sm text-slate-500">Loading recipe...</p></SharePageFrame>;
  }
  if (error) {
    return <SharePageFrame signedIn={signedIn}><p className="text-sm text-red-600">{error.message}</p></SharePageFrame>;
  }
  if (!recipe) {
    return <SharePageFrame signedIn={signedIn}><p className="text-sm text-slate-500">Recipe not found.</p></SharePageFrame>;
  }

  return (
    <SharePageFrame signedIn={signedIn}>
      <div className="mx-auto max-w-5xl space-y-4">
        {signedIn ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" disabled={copying || !selectedSpaceId} onClick={() => void onCopy()}>
              {copying ? 'Copying…' : 'Copy to my recipes'}
            </Button>
          </div>
        ) : null}
        {copyError ? <p className="text-sm text-red-600">{copyError}</p> : null}
        <RecipeArticle recipe={recipe} />
      </div>
    </SharePageFrame>
  );
}

function SharePageFrame({signedIn, children}: {signedIn: boolean; children: React.ReactNode}) {
  if (signedIn) {
    return <>{children}</>;
  }
  return <main className="min-h-screen bg-slate-50 p-4 md:p-8">{children}</main>;
}
