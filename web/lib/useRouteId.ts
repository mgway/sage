'use client';

import {usePathname} from 'next/navigation';
import {useEffect, useState} from 'react';
import {recipePrintSizeFromPath, routeIdFromPath} from '@/lib/appRoutes';

export function browserPathname(fallback: string): string {
  return typeof window === 'undefined' ? fallback : window.location.pathname;
}

export function useRouteId(prefix: string): string | null {
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(() => routeIdFromPath(pathname, prefix));

  useEffect(() => {
    setId(routeIdFromPath(window.location.pathname, prefix));
  }, [pathname, prefix]);

  return id;
}

export function usePrintSize(): 'letter' | 'card' {
  const pathname = usePathname();
  const [size, setSize] = useState<'letter' | 'card'>(() => recipePrintSizeFromPath(pathname));

  useEffect(() => {
    setSize(recipePrintSizeFromPath(window.location.pathname));
  }, [pathname]);

  return size;
}
