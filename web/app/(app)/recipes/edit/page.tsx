'use client';

import {LegacyQueryRedirect} from '@/components/LegacyQueryRedirect';
import {recipeEditPath} from '@/lib/appRoutes';

function toPath(id: string) {
  return recipeEditPath(id);
}

export default function RecipeEditIndexPage() {
  return <LegacyQueryRedirect missing="Missing recipe." toPath={toPath} />;
}
