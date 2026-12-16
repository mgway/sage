'use client';

import {createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {apolloClient} from './apollo';
import type {SpaceMembership, SpaceRole} from './types';

const SPACE_STORAGE_KEY = 'sage.selectedSpaceId';

type SpaceContextValue = {
  memberships: SpaceMembership[];
  selectedSpaceId: string | null;
  selectedSpace: SpaceMembership['space'] | null;
  selectedSpaceRole: SpaceRole | null;
  isSpaceOwner: boolean;
  setMemberships: (memberships: SpaceMembership[]) => void;
  selectSpace: (spaceId: string) => void;
  clearSpace: () => void;
};

const SpaceContext = createContext<SpaceContextValue | null>(null);

function readStoredSpaceId(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return localStorage.getItem(SPACE_STORAGE_KEY);
}

function parseRole(role: SpaceMembership['role']): SpaceRole | null {
  if (role === 'OWNER' || role === 'MEMBER') {
    return role;
  }
  return null;
}

export function SpaceProvider({children}: {children: ReactNode}) {
  const [memberships, setMembershipsState] = useState<SpaceMembership[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(() => readStoredSpaceId());

  const setMemberships = useCallback((nextMemberships: SpaceMembership[]) => {
    setMembershipsState(nextMemberships);
    setSelectedSpaceId((currentSpaceId) => {
      const storedSpaceId = typeof window !== 'undefined' ? localStorage.getItem(SPACE_STORAGE_KEY) : null;
      if (storedSpaceId && nextMemberships.some((membership) => membership.space.id === storedSpaceId)) {
        return storedSpaceId;
      }
      if (currentSpaceId && nextMemberships.some((membership) => membership.space.id === currentSpaceId)) {
        if (typeof window !== 'undefined') {
          localStorage.setItem(SPACE_STORAGE_KEY, currentSpaceId);
        }
        return currentSpaceId;
      }
      if (nextMemberships.length === 1) {
        const onlyId = nextMemberships[0]?.space.id;
        if (onlyId && typeof window !== 'undefined') {
          localStorage.setItem(SPACE_STORAGE_KEY, onlyId);
        }
        return onlyId ?? null;
      }
      if (typeof window !== 'undefined') {
        localStorage.removeItem(SPACE_STORAGE_KEY);
      }
      return null;
    });
  }, []);

  const selectSpace = useCallback((spaceId: string) => {
    localStorage.setItem(SPACE_STORAGE_KEY, spaceId);
    setSelectedSpaceId(spaceId);
  }, []);

  const clearSpace = useCallback(() => {
    localStorage.removeItem(SPACE_STORAGE_KEY);
    setSelectedSpaceId(null);
    void apolloClient.clearStore();
  }, []);

  const selectedSpace = useMemo(
    () => memberships.find((membership) => membership.space.id === selectedSpaceId)?.space ?? null,
    [memberships, selectedSpaceId],
  );
  const selectedSpaceRole = useMemo(() => {
    const raw = memberships.find((membership) => membership.space.id === selectedSpaceId)?.role;
    return parseRole(raw);
  }, [memberships, selectedSpaceId]);
  const isSpaceOwner = selectedSpaceRole === 'OWNER';

  const value = useMemo(
    () => ({
      memberships,
      selectedSpaceId,
      selectedSpace,
      selectedSpaceRole,
      isSpaceOwner,
      setMemberships,
      selectSpace,
      clearSpace,
    }),
    [clearSpace, isSpaceOwner, memberships, selectSpace, selectedSpace, selectedSpaceId, selectedSpaceRole, setMemberships],
  );

  useEffect(() => {
    const stored = readStoredSpaceId();
    if (stored && memberships.some((membership) => membership.space.id === stored)) {
      setSelectedSpaceId((current) => (current === stored ? current : stored));
    }
  }, [memberships]);

  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace() {
  const context = useContext(SpaceContext);
  if (!context) {
    throw new Error('useSpace must be used within SpaceProvider');
  }
  return context;
}
