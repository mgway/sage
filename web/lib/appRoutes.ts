/** Placeholder id used by the static export. CloudFront maps real ids onto this page. */
export const STATIC_ROUTE_ID = '_';

export function recipeViewPath(id: string): string {
  return `/recipes/view/${encodeURIComponent(id)}/`;
}

export function recipeEditPath(id: string): string {
  return `/recipes/edit/${encodeURIComponent(id)}/`;
}

export function recipePrintPath(id: string, size: 'letter' | 'card' = 'letter'): string {
  const base = `/recipes/print/${encodeURIComponent(id)}`;
  return size === 'card' ? `${base}/card/` : `${base}/`;
}

export function groceryListPath(id: string): string {
  return `/grocery/list/${encodeURIComponent(id)}/`;
}

export function recipeSharePath(token: string): string {
  return `/recipes/share/${encodeURIComponent(token)}/`;
}

export function routeIdFromPath(pathname: string, prefix: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/';
  const base = prefix.replace(/\/+$/, '');
  if (!path.startsWith(`${base}/`)) {
    return null;
  }
  const segment = path.slice(base.length + 1).split('/')[0];
  if (!segment || segment === STATIC_ROUTE_ID) {
    return null;
  }
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/** True when the path is this dynamic route but the real id is not in the router path yet. */
export function isUnresolvedStaticRoute(pathname: string, prefix: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/';
  const base = prefix.replace(/\/+$/, '');
  if (path === base) {
    return true;
  }
  if (!path.startsWith(`${base}/`)) {
    return false;
  }
  const segment = path.slice(base.length + 1).split('/')[0];
  return !segment || segment === STATIC_ROUTE_ID;
}

export function recipePrintSizeFromPath(pathname: string): 'letter' | 'card' {
  const path = pathname.replace(/\/+$/, '');
  return path.endsWith('/card') ? 'card' : 'letter';
}
