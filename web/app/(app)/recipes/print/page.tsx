'use client';

import {LegacyQueryRedirect} from '@/components/LegacyQueryRedirect';
import {recipePrintPath} from '@/lib/appRoutes';

function toPath(id: string, searchParams: URLSearchParams) {
  return recipePrintPath(id, searchParams.get('size') === 'card' ? 'card' : 'letter');
}

export default function RecipePrintIndexPage() {
  return <LegacyQueryRedirect missing="Missing recipe." toPath={toPath} />;
}
