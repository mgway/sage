'use client';

import {useQuery} from '@apollo/client/react';
import {getCurrentUser} from 'aws-amplify/auth';
import {usePathname, useRouter} from 'next/navigation';
import {type ReactNode, useEffect, useState} from 'react';
import {SpaceRequired} from './SpaceSwitcher';
import {CURRENT_USER_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {SpaceMembership} from '@/lib/types';

type CurrentUserData = {
  currentUser?: {
    memberOf?: SpaceMembership[] | null;
  } | null;
};

function getCurrentUserWithTimeout() {
  return Promise.race([
    getCurrentUser(),
    new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Timed out while checking Cognito session')), 8_000);
    }),
  ]);
}

export function RequireAuth({children}: {children: ReactNode}) {
  const router = useRouter();
  const pathname = usePathname();
  const {selectedSpaceId, setMemberships} = useSpace();
  const [hasAuthSession, setHasAuthSession] = useState(false);
  const [checkedAuth, setCheckedAuth] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCurrentUserWithTimeout()
      .then(() => {
        if (!cancelled) {
          setHasAuthSession(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCheckedAuth(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  const {data, loading, error} = useQuery<CurrentUserData>(CURRENT_USER_QUERY, {
    skip: !hasAuthSession,
    fetchPolicy: 'cache-and-network',
  });

  useEffect(() => {
    const memberships = data?.currentUser?.memberOf?.filter(Boolean) ?? [];
    if (data?.currentUser) {
      setMemberships(memberships);
    }
  }, [data, setMemberships]);

  if (!checkedAuth || (hasAuthSession && loading && !data)) {
    return <FullPageState message="Loading Sage..." />;
  }
  if (error) {
    return <FullPageState message={`Failed to load current user: ${error.message}`} />;
  }
  if (!selectedSpaceId) {
    return <SpaceRequired />;
  }
  return <>{children}</>;
}

function FullPageState({message}: {message: string}) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="max-w-xl rounded-lg border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">{message}</div>
    </main>
  );
}
