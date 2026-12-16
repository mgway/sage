'use client';

import {useMutation} from '@apollo/client/react';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {
  CONFIRM_RECIPE_PHOTO_UPLOAD_MUTATION,
  RECIPE_QUERY,
  RECIPES_QUERY,
  REMOVE_RECIPE_PHOTO_MUTATION,
  REORDER_RECIPE_PHOTOS_MUTATION,
  REQUEST_RECIPE_PHOTO_UPLOAD_MUTATION,
} from '@/lib/graphqlDocuments';
import type {RecipePhoto} from '@/lib/types';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function RecipePhotoSection({
  spaceId,
  recipeId,
  photos,
}: {
  spaceId: string;
  recipeId: string;
  photos: RecipePhoto[];
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refetch = [
    {query: RECIPE_QUERY, variables: {spaceId, id: recipeId}},
    {query: RECIPES_QUERY, variables: {spaceId}},
  ];
  const [requestUpload] = useMutation<{requestRecipePhotoUpload: {photoId: string; uploadUrl: string; contentType: string}}>(
    REQUEST_RECIPE_PHOTO_UPLOAD_MUTATION,
  );
  const [confirmUpload] = useMutation(CONFIRM_RECIPE_PHOTO_UPLOAD_MUTATION, {refetchQueries: refetch});
  const [removePhoto] = useMutation(REMOVE_RECIPE_PHOTO_MUTATION, {refetchQueries: refetch});
  const [reorderPhotos] = useMutation(REORDER_RECIPE_PHOTOS_MUTATION, {refetchQueries: refetch});
  const ordered = [...photos].sort((left, right) => left.position - right.position);

  async function onFiles(fileList: FileList | null) {
    const files = [...(fileList ?? [])];
    if (files.length === 0) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      for (const file of files) {
        if (!ALLOWED.has(file.type)) {
          throw new Error('Photos must be jpeg, png, or webp');
        }
        await uploadFile(file);
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not add the photo');
    } finally {
      setBusy(false);
    }
  }

  async function replacePhoto(photoId: string, file: File | undefined) {
    if (!file) {
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (!ALLOWED.has(file.type)) {
        throw new Error('Photos must be jpeg, png, or webp');
      }
      const upload = await uploadFile(file);
      const ids = ordered.map((photo) => photo.id);
      const index = ids.indexOf(photoId);
      if (index < 0) {
        throw new Error('That photo is no longer on the recipe');
      }
      ids.splice(index, 0, upload.photoId);
      await reorderPhotos({variables: {spaceId, recipeId, photoIds: ids}});
      await removePhoto({variables: {spaceId, recipeId, photoId}});
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not replace the photo');
    } finally {
      setBusy(false);
    }
  }

  async function uploadFile(file: File): Promise<{photoId: string}> {
    const {data} = await requestUpload({variables: {spaceId, recipeId, contentType: file.type}});
    const upload = data?.requestRecipePhotoUpload;
    if (!upload) {
      throw new Error('Could not start the upload');
    }
    const response = await fetch(upload.uploadUrl, {
      method: 'PUT',
      headers: {'content-type': upload.contentType},
      body: file,
    });
    if (!response.ok) {
      throw new Error('The photo upload failed');
    }
    await confirmUpload({
      variables: {spaceId, recipeId, photoId: upload.photoId, contentType: upload.contentType},
    });
    return upload;
  }

  async function move(index: number, direction: -1 | 1) {
    const next = [...ordered];
    const target = index + direction;
    const current = next[index];
    const swap = next[target];
    if (!current || !swap) {
      return;
    }
    next[index] = swap;
    next[target] = current;
    await reorderPhotos({variables: {spaceId, recipeId, photoIds: next.map((photo) => photo.id)}});
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Photos</h2>
        <label className="inline-flex cursor-pointer items-center rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-100">
          Add photos
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={busy}
            onChange={(event) => {
              void onFiles(event.target.files);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      {message ? <p className="text-sm text-red-600">{message}</p> : null}
      {ordered.length === 0 ? <p className="text-sm text-slate-500">No photos yet.</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((photo, index) => (
          <figure key={photo.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.thumbnailUrl || photo.url} alt="" className="aspect-video w-full object-cover" />
            <figcaption className="flex gap-2 p-2">
              <Button type="button" variant="outline" size="sm" disabled={index === 0 || busy} onClick={() => void move(index, -1)}>Up</Button>
              <Button type="button" variant="outline" size="sm" disabled={index === ordered.length - 1 || busy} onClick={() => void move(index, 1)}>Down</Button>
              <label className="inline-flex h-9 cursor-pointer items-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium hover:bg-slate-100">
                Replace
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  disabled={busy}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    void replacePhoto(photo.id, file);
                  }}
                />
              </label>
              <Button type="button" variant="destructive" size="sm" disabled={busy} onClick={() => void removePhoto({variables: {spaceId, recipeId, photoId: photo.id}})}>
                Remove
              </Button>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
