'use client';

import {Button} from './ui/button';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from './ui/select';
import {ThemeToggle} from './ThemeToggle';
import Link from 'next/link';
import {useSpace} from '@/lib/space';
import {cn} from '@/lib/utils';

export function SpaceSwitcher({
  className,
  selectTriggerClassName,
  onNavigate,
}: {
  className?: string;
  selectTriggerClassName?: string;
  onNavigate?: () => void;
} = {}) {
  const {memberships, selectedSpaceId, selectSpace} = useSpace();

  if (memberships.length === 0) {
    return (
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        No spaces found for this account.
      </div>
    );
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
      <Button asChild variant="outline" size="sm">
        <Link href="/space" onClick={onNavigate}>Manage space</Link>
      </Button>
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
