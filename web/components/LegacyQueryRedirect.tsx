'use client';

import {useRouter, useSearchParams} from 'next/navigation';
import {Suspense, useEffect} from 'react';

export function LegacyQueryRedirect({
  missing,
  toPath,
}: {
  missing: string;
  toPath: (id: string, searchParams: URLSearchParams) => string;
}) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading...</p>}>
      <LegacyQueryRedirectInner missing={missing} toPath={toPath} />
    </Suspense>
  );
}

function LegacyQueryRedirectInner({
  missing,
  toPath,
}: {
  missing: string;
  toPath: (id: string, searchParams: URLSearchParams) => string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const id = searchParams.get('id');

  useEffect(() => {
    if (!id) {
      return;
    }
    router.replace(toPath(id, searchParams));
  }, [id, router, searchParams, toPath]);

  if (id) {
    return <p className="text-sm text-slate-500">Loading...</p>;
  }
  return <p className="text-sm text-slate-500">{missing}</p>;
}
