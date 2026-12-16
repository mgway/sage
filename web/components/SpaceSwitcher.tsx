'use client';

import {useMutation} from '@apollo/client/react';
import {zodResolver} from '@hookform/resolvers/zod';
import {useState} from 'react';
import {useForm} from 'react-hook-form';
import {z} from 'zod';
import {Button} from './ui/button';
import {Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger} from './ui/dialog';
import {Input} from './ui/input';
import {Label} from './ui/label';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from './ui/select';
import {ThemeToggle} from './ThemeToggle';
import {CREATE_SPACE_MUTATION, CURRENT_USER_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import {cn} from '@/lib/utils';

const schema = z.object({name: z.string().min(1, 'Name is required')});
type FormValues = z.infer<typeof schema>;

export function SpaceSwitcher({className, selectTriggerClassName}: {className?: string; selectTriggerClassName?: string} = {}) {
  const {memberships, selectedSpaceId, selectSpace} = useSpace();
  const [createOpen, setCreateOpen] = useState(false);
  const [createSpace, {loading: creating}] = useMutation<{createSpace?: {id: string} | null}>(CREATE_SPACE_MUTATION, {
    refetchQueries: [{query: CURRENT_USER_QUERY}],
  });
  const form = useForm<FormValues>({resolver: zodResolver(schema), defaultValues: {name: ''}});

  if (memberships.length === 0) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        No spaces found for this account.
      </div>
    );
  }

  async function onCreate(values: FormValues) {
    const {data} = await createSpace({variables: {name: values.name.trim()}});
    const newId = data?.createSpace?.id;
    form.reset({name: ''});
    setCreateOpen(false);
    if (newId) {
      selectSpace(newId);
    }
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Select value={selectedSpaceId ?? ''} onValueChange={selectSpace}>
        <SelectTrigger className={cn('w-56 min-w-[12rem]', selectTriggerClassName)}>
          <SelectValue placeholder="Select space" />
        </SelectTrigger>
        <SelectContent>
          {memberships.map((membership) => (
            <SelectItem key={membership.space.id} value={membership.space.id}>
              {membership.space.name ?? membership.space.id}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogTrigger asChild>
          <Button type="button" variant="outline" size="sm">New space</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create space</DialogTitle>
            <DialogDescription>Add another space. You will be the owner.</DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(onCreate)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-space-name">Space name</Label>
              <Input id="new-space-name" {...form.register('name')} placeholder="e.g. Weeknight kitchen" />
              {form.formState.errors.name ? <p className="text-sm text-red-600">{form.formState.errors.name.message}</p> : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={creating}>{creating ? 'Creating…' : 'Create'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function SpaceRequired() {
  const {memberships, selectSpace} = useSpace();
  if (memberships.length === 0) {
    return (
      <div className="mx-auto mt-20 max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center shadow-sm">
        <div className="fixed right-4 top-4 z-30"><ThemeToggle /></div>
        <h1 className="text-xl font-semibold">No space access</h1>
        <p className="mt-2 text-sm text-slate-500">Your account is signed in, but it is not attached to a space yet.</p>
      </div>
    );
  }
  return (
    <div className="mx-auto mt-20 max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
      <div className="fixed right-4 top-4 z-30"><ThemeToggle /></div>
      <h1 className="text-xl font-semibold">Choose a space</h1>
      <p className="mt-2 text-sm text-slate-500">Select the space to open.</p>
      <div className="mt-6 grid gap-2">
        {memberships.map((membership) => (
          <Button key={membership.space.id} variant="outline" onClick={() => selectSpace(membership.space.id)}>
            {membership.space.name ?? membership.space.id}
          </Button>
        ))}
      </div>
    </div>
  );
}
