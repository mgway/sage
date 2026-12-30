'use client';

import {LegacyQueryRedirect} from '@/components/LegacyQueryRedirect';
import {groceryListPath} from '@/lib/appRoutes';

function toPath(id: string) {
  return groceryListPath(id);
}

export default function GroceryListIndexPage() {
  return <LegacyQueryRedirect missing="Missing list." toPath={toPath} />;
}
