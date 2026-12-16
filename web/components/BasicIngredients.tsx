'use client';

import {useMutation, useQuery} from '@apollo/client/react';
import {Trash2} from 'lucide-react';
import {useState} from 'react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {ADD_BASIC_INGREDIENT_MUTATION, BASIC_INGREDIENTS_QUERY, REMOVE_BASIC_INGREDIENT_MUTATION} from '@/lib/graphqlDocuments';

export function BasicIngredients({spaceId}: {spaceId: string}) {
  const {data, loading} = useQuery<{basicIngredients: string[]}>(BASIC_INGREDIENTS_QUERY, {
    variables: {spaceId},
  });
  const refetch = [{query: BASIC_INGREDIENTS_QUERY, variables: {spaceId}}];
  const [addIngredient] = useMutation(ADD_BASIC_INGREDIENT_MUTATION, {refetchQueries: refetch});
  const [removeIngredient] = useMutation(REMOVE_BASIC_INGREDIENT_MUTATION, {refetchQueries: refetch});
  const [name, setName] = useState('');
  const basics = data?.basicIngredients ?? [];

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
      <div>
        <h2 className="text-lg font-semibold">Basic ingredients</h2>
        <p className="text-sm text-slate-500">These items will be excluded by default when you add ingredients from a recipe to a grocery list</p>
      </div>
      {loading && basics.length === 0 ? <p className="text-sm text-slate-500">Loading basic ingredients...</p> : null}
      {basics.length === 0 && !loading ? <p className="text-sm text-slate-500">None yet.</p> : null}
      <ul className="flex flex-wrap gap-2">
        {basics.map((ingredient) => (
          <li key={ingredient} className="flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1 text-sm">
            {ingredient}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="px-2 text-red-700 hover:text-red-800"
              aria-label={`Remove ${ingredient}`}
              onClick={() => void removeIngredient({variables: {spaceId, name: ingredient}})}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const next = name.trim();
          if (!next) {
            return;
          }
          void addIngredient({variables: {spaceId, name: next}});
          setName('');
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="basic-ingredient">Add a basic ingredient</Label>
          <Input id="basic-ingredient" value={name} onChange={(event) => setName(event.target.value)} placeholder="onion" />
        </div>
        <Button type="submit" disabled={!name.trim()}>Add</Button>
      </form>
    </section>
  );
}
