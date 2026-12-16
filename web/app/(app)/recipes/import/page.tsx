'use client';

import {useMutation} from '@apollo/client/react';
import {useRouter} from 'next/navigation';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {PREPARE_RECIPE_IMPORT_MUTATION, RECIPES_QUERY, START_RECIPE_IMPORT_MUTATION} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function ImportRecipePage() {
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [prepare] = useMutation<{
    prepareRecipeImport: {recipe: {id: string}; uploads: Array<{photoId: string; uploadUrl: string; contentType: string}>};
  }>(PREPARE_RECIPE_IMPORT_MUTATION);
  const [start] = useMutation(START_RECIPE_IMPORT_MUTATION, {
    refetchQueries: selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [],
  });

  async function onImport() {
    if (!selectedSpaceId || files.length === 0) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ordered = [...files].sort((left, right) => left.name.localeCompare(right.name, undefined, {numeric: true, sensitivity: 'base'}));
      const {data} = await prepare({
        variables: {
          spaceId: selectedSpaceId,
          files: ordered.map((file) => ({contentType: file.type, fileName: file.name})),
        },
      });
      const prepared = data?.prepareRecipeImport;
      if (!prepared) {
        throw new Error('Could not start the import');
      }
      if (prepared.uploads.length !== ordered.length) {
        throw new Error('The upload did not match the selected photos');
      }
      for (let index = 0; index < ordered.length; index += 1) {
        const file = ordered[index];
        const upload = prepared.uploads[index];
        if (!file || !upload) {
          continue;
        }
        const response = await fetch(upload.uploadUrl, {
          method: 'PUT',
          headers: {'content-type': upload.contentType},
          body: file,
        });
        if (!response.ok) {
          throw new Error('A photo failed to upload');
        }
      }
      await start({variables: {spaceId: selectedSpaceId, recipeId: prepared.recipe.id}});
      router.push(`/recipes/edit?id=${encodeURIComponent(prepared.recipe.id)}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not import the recipe');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Import a recipe</h1>
      </div>
      <label className="block rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm">
        <span className="font-medium">Choose photos</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          multiple
          className="mt-3 block w-full text-sm"
          onChange={(event) => {
            const next = [...(event.target.files ?? [])];
            const invalid = next.find((file) => !ALLOWED.has(file.type));
            if (invalid) {
              setError('Photos must be jpeg, png, or webp');
              setFiles([]);
              return;
            }
            setError(null);
            setFiles(next.slice(0, 8));
          }}
        />
      </label>
      {files.length > 0 ? <p className="text-sm text-slate-600">{files.length} photo{files.length === 1 ? '' : 's'} selected</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <Button type="button" disabled={busy || files.length === 0} onClick={() => void onImport()}>
        {busy ? 'Uploading…' : 'Read recipe'}
      </Button>
    </div>
  );
}
