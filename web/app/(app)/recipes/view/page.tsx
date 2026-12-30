'use client';

import {LegacyQueryRedirect} from '@/components/LegacyQueryRedirect';
import {recipeViewPath} from '@/lib/appRoutes';

function toPath(id: string) {
  return recipeViewPath(id);
}

export default function RecipeViewIndexPage() {
  return <LegacyQueryRedirect missing="Missing recipe." toPath={toPath} />;
}
