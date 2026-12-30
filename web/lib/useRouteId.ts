'use client';

import {usePathname} from 'next/navigation';
import {useEffect, useState} from 'react';
import {isUnresolvedStaticRoute, recipePrintSizeFromPath, routeIdFromPath} from '@/lib/appRoutes';

export function useRouteId(prefix: string): string | null {
  const pathname = usePathname();
  const routerId = routeIdFromPath(pathname, prefix);
  const [browserId, setBrowserId] = useState<string | null>(routerId);

  useEffect(() => {
    setBrowserId(routeIdFromPath(window.location.pathname, prefix));
  }, [pathname, prefix]);

  if (routerId) {
    return routerId;
  }
  // Next commits history after render, so window.location can lag one navigation behind.
  // Only fall back to the browser URL when the router path is still the static placeholder.
  if (isUnresolvedStaticRoute(pathname, prefix)) {
    return browserId;
  }
  return null;
}

export function usePrintSize(): 'letter' | 'card' {
  const pathname = usePathname();
  const routerSize = recipePrintSizeFromPath(pathname);
  const [browserSize, setBrowserSize] = useState<'letter' | 'card'>(routerSize);

  useEffect(() => {
    setBrowserSize(recipePrintSizeFromPath(window.location.pathname));
  }, [pathname]);

  if (isUnresolvedStaticRoute(pathname, '/recipes/print')) {
    return browserSize;
  }
  return routerSize;
}
