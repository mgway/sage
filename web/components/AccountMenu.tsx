'use client';

import {Menu} from 'lucide-react';
import Link from 'next/link';
import {useEffect, useRef, useState} from 'react';
import {Button} from '@/components/ui/button';
import {cn} from '@/lib/utils';

export function AccountMenu({
  onSignOut,
  onNavigate,
  fullWidth = false,
  menuPlacement = 'down',
}: {
  onSignOut: () => void;
  onNavigate?: () => void;
  fullWidth?: boolean;
  menuPlacement?: 'up' | 'down';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative', fullWidth && 'w-full')}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn(fullWidth ? 'w-full justify-center' : 'px-2')}
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Menu className="h-5 w-5" aria-hidden />
      </Button>
      {open ? (
        <div
          role="menu"
          className={cn(
            'absolute z-40 min-w-40 rounded-md border border-slate-200 bg-white py-1 shadow-md',
            menuPlacement === 'up' ? 'bottom-full mb-1' : 'mt-1',
            fullWidth ? 'left-0 right-0' : 'right-0',
          )}
        >
          <Link
            href="/settings"
            role="menuitem"
            className="block px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
          >
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
