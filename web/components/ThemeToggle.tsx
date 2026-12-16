'use client';

import {Moon, Sun} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {useTheme} from '@/lib/theme';

export function ThemeToggle() {
  const {toggleTheme} = useTheme();
  return (
    <Button type="button" variant="ghost" size="sm" className="px-2" aria-label="Toggle light and dark mode" onClick={toggleTheme}>
      <Sun className="hidden h-5 w-5 dark:block" aria-hidden />
      <Moon className="h-5 w-5 dark:hidden" aria-hidden />
    </Button>
  );
}
