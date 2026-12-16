'use client';

import {useQuery} from '@apollo/client/react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense} from 'react';
import {GroceryListEditor} from '@/components/GroceryListEditor';
import {GROCERY_LIST_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {GroceryList} from '@/lib/types';

export default function GroceryListPage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <GroceryListContent />
    </Suspense>
  );
}

function GroceryListContent() {
  const params = useSearchParams();
  const id = params.get('id');
  const {selectedSpaceId} = useSpace();
  const {data, loading, error} = useQuery<{groceryList: GroceryList | null}>(GROCERY_LIST_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
  });
  const list = data?.groceryList;

  if (!id) {
    return <p className="text-sm text-slate-500">Missing list.</p>;
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/grocery" className="text-sm text-slate-500 hover:underline">All lists</Link>
        <h1 className="text-2xl font-semibold">{list?.name ?? 'Grocery list'}</h1>
      </div>
      {error ? <p className="text-sm text-red-600">{error.message}</p> : null}
      {loading && !list ? <p className="text-sm text-slate-500">Loading list...</p> : null}
      {list && selectedSpaceId ? <GroceryListEditor spaceId={selectedSpaceId} listId={list.id} items={list.items} /> : null}
    </div>
  );
}
