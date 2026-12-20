'use client';

import {useMutation} from '@apollo/client/react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useRef, useState, type FormEvent, type RefObject} from 'react';
import {Button} from '@/components/ui/button';
import {Card, CardContent, CardDescription, CardHeader, CardTitle} from '@/components/ui/card';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {
  IMPORT_RECIPE_FROM_URL_MUTATION,
  PREPARE_RECIPE_COLLECTION_IMPORT_MUTATION,
  PREPARE_RECIPE_IMPORT_MUTATION,
  RECIPES_QUERY,
  START_RECIPE_COLLECTION_IMPORT_MUTATION,
  START_RECIPE_IMPORT_MUTATION,
} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RECIPE_PHOTOS = 8;
const MAX_COLLECTION_PHOTOS = 50;

type CollectionSummary = {
  queued: number;
  failed: Array<{recipeId: string; message: string}>;
};

export default function ImportRecipePage() {
  const router = useRouter();
  const {selectedSpaceId} = useSpace();
  const recipeInputRef = useRef<HTMLInputElement>(null);
  const collectionInputRef = useRef<HTMLInputElement>(null);
  const [recipeFiles, setRecipeFiles] = useState<File[]>([]);
  const [collectionFiles, setCollectionFiles] = useState<File[]>([]);
  const [recipeUrl, setRecipeUrl] = useState('');
  const [recipeError, setRecipeError] = useState<string | null>(null);
  const [collectionError, setCollectionError] = useState<string | null>(null);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [recipeBusy, setRecipeBusy] = useState(false);
  const [collectionBusy, setCollectionBusy] = useState(false);
  const [urlBusy, setUrlBusy] = useState(false);
  const [collectionProgress, setCollectionProgress] = useState<string | null>(null);
  const [collectionSummary, setCollectionSummary] = useState<CollectionSummary | null>(null);
  const refetch = selectedSpaceId ? [{query: RECIPES_QUERY, variables: {spaceId: selectedSpaceId}}] : [];
  const [prepareRecipe] = useMutation<{
    prepareRecipeImport: {recipe: {id: string}; uploads: Array<{photoId: string; uploadUrl: string; contentType: string}>};
  }>(PREPARE_RECIPE_IMPORT_MUTATION);
  const [startRecipe] = useMutation(START_RECIPE_IMPORT_MUTATION, {refetchQueries: refetch});
  const [importFromUrl] = useMutation<{
    importRecipeFromUrl: {id: string; importStatus: string};
  }>(IMPORT_RECIPE_FROM_URL_MUTATION, {refetchQueries: refetch});
  const [prepareCollection] = useMutation<{
    prepareRecipeCollectionImport: {
      recipes: Array<{id: string}>;
      uploads: Array<{recipeId: string; photoId: string; uploadUrl: string; contentType: string}>;
    };
  }>(PREPARE_RECIPE_COLLECTION_IMPORT_MUTATION);
  const [startCollection] = useMutation<{
    startRecipeCollectionImport: CollectionSummary;
  }>(START_RECIPE_COLLECTION_IMPORT_MUTATION, {refetchQueries: refetch});

  async function onImportRecipe() {
    if (!selectedSpaceId || recipeFiles.length === 0) {
      return;
    }
    setRecipeBusy(true);
    setRecipeError(null);
    try {
      const ordered = sortFiles(recipeFiles);
      const {data} = await prepareRecipe({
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
        await putPhoto(file, upload.uploadUrl, upload.contentType);
      }
      await startRecipe({variables: {spaceId: selectedSpaceId, recipeId: prepared.recipe.id}});
      router.push(`/recipes/edit?id=${encodeURIComponent(prepared.recipe.id)}`);
    } catch (caught) {
      setRecipeError(caught instanceof Error ? caught.message : 'Could not import the recipe');
    } finally {
      setRecipeBusy(false);
    }
  }

  async function onImportCollection() {
    if (!selectedSpaceId || collectionFiles.length === 0) {
      return;
    }
    setCollectionBusy(true);
    setCollectionError(null);
    setCollectionSummary(null);
    setCollectionProgress('Preparing drafts…');
    try {
      const ordered = sortFiles(collectionFiles);
      const {data} = await prepareCollection({
        variables: {
          spaceId: selectedSpaceId,
          files: ordered.map((file) => ({contentType: file.type, fileName: file.name})),
        },
      });
      const prepared = data?.prepareRecipeCollectionImport;
      if (!prepared) {
        throw new Error('Could not start the collection import');
      }
      if (prepared.uploads.length !== ordered.length) {
        throw new Error('The upload did not match the selected photos');
      }
      const uploadsByRecipe = new Map(prepared.uploads.map((upload) => [upload.recipeId, upload]));
      for (let index = 0; index < ordered.length; index += 1) {
        const file = ordered[index];
        const recipe = prepared.recipes[index];
        const upload = recipe ? uploadsByRecipe.get(recipe.id) : undefined;
        if (!file || !recipe || !upload) {
          throw new Error('The upload did not match the selected photos');
        }
        setCollectionProgress(`Uploading ${index + 1} of ${ordered.length}…`);
        await putPhoto(file, upload.uploadUrl, upload.contentType);
      }
      setCollectionProgress('Starting readers…');
      const {data: started} = await startCollection({
        variables: {
          spaceId: selectedSpaceId,
          recipeIds: prepared.recipes.map((recipe) => recipe.id),
        },
      });
      const summary = started?.startRecipeCollectionImport;
      if (!summary) {
        throw new Error('Could not queue the collection import');
      }
      setCollectionSummary(summary);
      setCollectionFiles([]);
      if (collectionInputRef.current) {
        collectionInputRef.current.value = '';
      }
    } catch (caught) {
      setCollectionError(caught instanceof Error ? caught.message : 'Could not import the collection');
    } finally {
      setCollectionBusy(false);
      setCollectionProgress(null);
    }
  }

  async function onImportUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = recipeUrl.trim();
    if (!selectedSpaceId || !trimmed) {
      return;
    }
    setUrlBusy(true);
    setUrlError(null);
    try {
      const {data} = await importFromUrl({
        variables: {spaceId: selectedSpaceId, url: trimmed},
      });
      const created = data?.importRecipeFromUrl;
      if (!created) {
        throw new Error('Could not start the import');
      }
      router.push(`/recipes/edit?id=${encodeURIComponent(created.id)}`);
    } catch (caught) {
      setUrlError(caught instanceof Error ? caught.message : 'Could not import the recipe');
    } finally {
      setUrlBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Import recipes</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Import from URL</CardTitle>
          <CardDescription>Paste a link to a recipe web page. It will be fetched and read into a draft. If a website has a separate URL for the print format, use that.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(event) => void onImportUrl(event)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recipe-url">Recipe URL</Label>
              <Input
                id="recipe-url"
                type="url"
                value={recipeUrl}
                disabled={urlBusy}
                placeholder="https://example.com/recipes/tomato-soup"
                onChange={(event) => {
                  setRecipeUrl(event.target.value);
                  setUrlError(null);
                }}
              />
            </div>
            {urlError ? <p className="text-sm text-red-600">{urlError}</p> : null}
            <Button type="submit" disabled={urlBusy || !recipeUrl.trim()}>
              {urlBusy ? 'Starting…' : 'Read recipe'}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import a single recipe</CardTitle>
          <CardDescription>Select one or more photos of the same recipe. They are read into a single draft.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <PhotoPicker
            inputRef={recipeInputRef}
            maxFiles={MAX_RECIPE_PHOTOS}
            disabled={recipeBusy}
            onFiles={(files, error) => {
              setRecipeError(error);
              setRecipeFiles(files);
            }}
          />
          {recipeFiles.length > 0 ? (
            <p className="text-sm text-slate-600">{recipeFiles.length} photo{recipeFiles.length === 1 ? '' : 's'} selected</p>
          ) : null}
          {recipeError ? <p className="text-sm text-red-600">{recipeError}</p> : null}
          <Button type="button" disabled={recipeBusy || recipeFiles.length === 0} onClick={() => void onImportRecipe()}>
            {recipeBusy ? 'Uploading…' : 'Read recipe'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Import recipe collection</CardTitle>
          <CardDescription>
            Select up to {MAX_COLLECTION_PHOTOS} photos. Each photo becomes its own recipe draft. Reading continues in the background; open the recipes list as titles fill in.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <PhotoPicker
            inputRef={collectionInputRef}
            maxFiles={MAX_COLLECTION_PHOTOS}
            disabled={collectionBusy}
            onFiles={(files, error) => {
              setCollectionError(error);
              setCollectionFiles(files);
              setCollectionSummary(null);
            }}
          />
          {collectionFiles.length > 0 ? (
            <p className="text-sm text-slate-600">{collectionFiles.length} photo{collectionFiles.length === 1 ? '' : 's'} selected</p>
          ) : null}
          {collectionProgress ? <p className="text-sm text-slate-600">{collectionProgress}</p> : null}
          {collectionError ? <p className="text-sm text-red-600">{collectionError}</p> : null}
          {collectionSummary ? (
            <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
              <p>
                Started reading {collectionSummary.queued} recipe{collectionSummary.queued === 1 ? '' : 's'}.
                {' '}
                <Link href="/recipes" className="font-medium text-sage-800 underline">Open recipes</Link>
              </p>
              {collectionSummary.failed.length > 0 ? (
                <p className="text-red-600">
                  {collectionSummary.failed.length} recipe{collectionSummary.failed.length === 1 ? '' : 's'} could not be queued.
                </p>
              ) : null}
            </div>
          ) : null}
          <Button type="button" disabled={collectionBusy || collectionFiles.length === 0} onClick={() => void onImportCollection()}>
            {collectionBusy ? 'Working…' : 'Read collection'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

function PhotoPicker({
  inputRef,
  maxFiles,
  disabled,
  onFiles,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  maxFiles: number;
  disabled?: boolean;
  onFiles: (files: File[], error: string | null) => void;
}) {
  return (
    <label className="block rounded-lg border border-dashed border-slate-300 bg-white p-6 text-sm">
      <span className="font-medium">Choose photos</span>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        multiple
        disabled={disabled}
        className="mt-3 block w-full text-sm"
        onChange={(event) => {
          const next = [...(event.target.files ?? [])];
          const invalid = next.find((file) => !ALLOWED.has(file.type));
          if (invalid) {
            onFiles([], 'Photos must be jpeg, png, or webp');
            return;
          }
          if (next.length > maxFiles) {
            onFiles([], `Choose up to ${maxFiles} photos`);
            return;
          }
          onFiles(next, null);
        }}
      />
    </label>
  );
}

function sortFiles(files: File[]): File[] {
  return [...files].sort((left, right) => left.name.localeCompare(right.name, undefined, {numeric: true, sensitivity: 'base'}));
}

async function putPhoto(file: File, uploadUrl: string, contentType: string): Promise<void> {
  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {'content-type': contentType},
    body: file,
  });
  if (!response.ok) {
    throw new Error('A photo failed to upload');
  }
}
