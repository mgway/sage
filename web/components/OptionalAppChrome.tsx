'use client';

import {useQuery} from '@apollo/client/react';
import {getCurrentUser} from 'aws-amplify/auth';
import {type ReactNode, useEffect, useState} from 'react';
import {AppShell} from './AppShell';
import {SpaceRequired} from './SpaceSwitcher';
import {CURRENT_USER_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {SpaceMembership} from '@/lib/types';

type CurrentUserData = {
  currentUser?: {
    memberOf?: SpaceMembership[] | null;
  } | null;
};

export function OptionalAppChrome({
  children,
  signedInFallback,
}: {
  children: (state: {signedIn: boolean}) => ReactNode;
  signedInFallback?: ReactNode;
}) {
  const {selectedSpaceId, setMemberships} = useSpace();
  const [checkedAuth, setCheckedAuth] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCurrentUser()
      .then(() => {
        if (!cancelled) {
          setSignedIn(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSignedIn(false);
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
  }, []);

  const {data, loading, error} = useQuery<CurrentUserData>(CURRENT_USER_QUERY, {
    skip: !signedIn,
    fetchPolicy: 'cache-and-network',
  });

  useEffect(() => {
    const memberships = data?.currentUser?.memberOf?.filter(Boolean) ?? [];
    if (data?.currentUser) {
      setMemberships(memberships);
    }
  }, [data, setMemberships]);

  if (!checkedAuth || (signedIn && loading && !data)) {
    return <p className="p-6 text-sm text-slate-500">Loading...</p>;
  }
  if (signedIn && error) {
    return <p className="p-6 text-sm text-red-600">{error.message}</p>;
  }
  if (signedIn && !selectedSpaceId) {
    return signedInFallback ?? <SpaceRequired />;
  }
  if (signedIn) {
    return <AppShell>{children({signedIn: true})}</AppShell>;
  }
  return <>{children({signedIn: false})}</>;
}
