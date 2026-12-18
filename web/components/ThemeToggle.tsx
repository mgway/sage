'use client';

import {Moon, Sun} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useTheme} from '@/lib/theme';

export function ThemeToggle({showLabel = false}: {showLabel?: boolean}) {
  const {toggleTheme} = useTheme();
  return (
    <Button
      type="button"
      variant={showLabel ? 'outline' : 'ghost'}
      size="sm"
      className={showLabel ? 'w-full justify-center gap-2' : 'px-2'}
      aria-label="Toggle light and dark mode"
      onClick={toggleTheme}
    >
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden />
      <Moon className="h-5 w-5 dark:hidden" aria-hidden />
      {showLabel ? (
        <>
          <span className="hidden dark:inline">Light mode</span>
          <span className="dark:hidden">Dark mode</span>
        </>
      ) : null}
    </Button>
  );
}
