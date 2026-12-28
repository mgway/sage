'use client';

import {useQuery} from '@apollo/client/react';
import {RefreshCw} from 'lucide-react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {Suspense, useState} from 'react';
import {GroceryListEditor} from '@/components/GroceryListEditor';
import {Button} from '@/components/ui/button';
import {useGroceryListChanges, usePageVisible} from '@/lib/groceryEvents';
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
  const visible = usePageVisible();
  const {data, loading, error, refetch} = useQuery<{groceryList: GroceryList | null}>(GROCERY_LIST_QUERY, {
    variables: {spaceId: selectedSpaceId ?? '', id: id ?? ''},
    skip: !selectedSpaceId || !id,
    fetchPolicy: 'cache-and-network',
    pollInterval: visible ? 60_000 : 0,
  });
  useGroceryListChanges(selectedSpaceId, id, visible, refetch);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const list = data?.groceryList;

  async function refresh() {
    setRefreshError(null);
    setRefreshing(true);
    try {
      await refetch();
    } catch (caught) {
      setRefreshError(caught instanceof Error ? caught.message : 'Could not refresh the list');
    } finally {
      setRefreshing(false);
    }
  }

  if (!id) {
    return <p className="text-sm text-slate-500">Missing list.</p>;
  }
  return (
    <div className="mx-auto flex h-[calc(100dvh-6rem)] max-w-3xl flex-col gap-4 md:h-[calc(100dvh-8rem)]">
      {refreshError ? <p className="text-sm text-red-600">{refreshError}</p> : null}
      {error && !list ? <p className="text-sm text-red-600">{error.message}</p> : null}
      {loading && !list ? <p className="text-sm text-slate-500">Loading list...</p> : null}
      {list && selectedSpaceId ? (
        <GroceryListEditor
          spaceId={selectedSpaceId}
          listId={list.id}
          items={list.items}
          heading={(
            <div>
              <Link href="/grocery" className="text-sm text-slate-500 hover:underline">All lists</Link>
              <h1 className="text-2xl font-semibold">{list.name}</h1>
            </div>
          )}
          actions={(
            <Button type="button" variant="outline" size="sm" className="gap-2" disabled={refreshing} onClick={() => void refresh()}>
              <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
              Refresh
            </Button>
          )}
        />
      ) : (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Link href="/grocery" className="text-sm text-slate-500 hover:underline">All lists</Link>
            <h1 className="text-2xl font-semibold">Grocery list</h1>
          </div>
          <Button type="button" variant="outline" size="sm" className="gap-2" disabled={!selectedSpaceId || refreshing} onClick={() => void refresh()}>
            <RefreshCw className={refreshing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
            Refresh
          </Button>
        </div>
      )}
    </div>
  );
}
