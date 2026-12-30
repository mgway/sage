import type {Unit} from './units';

export type SpaceRole = 'OWNER' | 'MEMBER';

export type SpaceMembership = {
  role?: SpaceRole | string | null;
  space: {
    id: string;
    name?: string | null;
  };
};

export type RecipeIngredient = {
  id: string;
  quantity?: string | null;
  unit?: Unit | string | null;
  name: string;
  note?: string | null;
  position: number;
  section?: boolean;
};

export type RecipeStep = {
  id: string;
  text: string;
  position: number;
};

export type RecipePhoto = {
  id: string;
  url: string;
  thumbnailUrl?: string | null;
  position: number;
  tags?: string[];
};

export type RecipeImportStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED';

export type Recipe = {
  id: string;
  title: string;
  servings?: number | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  notes?: string | null;
  source?: string | null;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: RecipeStep[];
  photos: RecipePhoto[];
  coverPhotoUrl?: string | null;
  coverThumbnailUrl?: string | null;
  draft: boolean;
  importStatus?: RecipeImportStatus | null;
  importError?: string | null;
  shareToken?: string | null;
};

export type RecipeSummary = {
  id: string;
  title: string;
  servings?: number | null;
  prepMinutes?: number | null;
  cookMinutes?: number | null;
  tags: string[];
  draft: boolean;
  importStatus?: RecipeImportStatus | null;
  coverPhotoUrl?: string | null;
  coverThumbnailUrl?: string | null;
};

export type RecipeWriteInput = {
  title: string;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  notes: string | null;
  source: string | null;
  tags: string[];
  ingredients: Array<{
    quantity: string | null;
    unit: string | null;
    name: string;
    note: string | null;
    section: boolean;
  }>;
  steps: Array<{text: string}>;
  draft: boolean;
};

export type MenuIngredient = {
  id: string;
  name: string;
  quantity?: string | null;
  unit?: string | null;
};

export type MenuRecipe = RecipeSummary & {
  ingredients: RecipeIngredient[];
};

export type Menu = {
  recipes: MenuRecipe[];
  ingredients: MenuIngredient[];
};

export type GroceryAddItem = {
  id: string;
  name: string;
  quantity?: string | null;
  unit?: string | null;
  note?: string | null;
};

export type GroceryItem = {
  id: string;
  name: string;
  note?: string | null;
  quantity?: string | null;
  unit?: string | null;
  checked: boolean;
  position: number;
};

export type GroceryListSummary = {
  id: string;
  name: string;
};

export type GroceryList = GroceryListSummary & {
  items: GroceryItem[];
};

export type SpaceMember = {
  role: SpaceRole | string;
  user: {
    id: string;
    displayName?: string | null;
    email?: string | null;
  };
};

export type SpaceInvite = {
  email: string;
  role: string;
  createdAt?: string | null;
};

export type SpaceDetails = {
  id: string;
  name?: string | null;
  members: SpaceMember[];
  pendingInvites: SpaceInvite[];
};
