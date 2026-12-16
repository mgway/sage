'use client';

import {signOut} from 'aws-amplify/auth';
import {BookOpen, Menu, ShoppingCart, UsersRound} from 'lucide-react';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useState} from 'react';
import {SpaceSwitcher} from './SpaceSwitcher';
import {ThemeToggle} from './ThemeToggle';
import {Button} from './ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger} from './ui/dialog';
import {useSpace} from '@/lib/space';
import {cn} from '@/lib/utils';

const navItems = [
  {href: '/recipes', label: 'Recipes', icon: BookOpen},
  {href: '/grocery', label: 'Grocery', icon: ShoppingCart},
  {href: '/space', label: 'Space', icon: UsersRound},
];

export function AppShell({children}: {children: React.ReactNode}) {
  const pathname = usePathname();
  const router = useRouter();
  const {clearSpace} = useSpace();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function handleSignOut() {
    setMobileNavOpen(false);
    clearSpace();
    await signOut({global: true});
    router.replace('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-slate-200 bg-white p-4 md:block">
        <Link href="/recipes" className="flex items-center gap-2 text-lg font-semibold text-slate-950">
          <BookOpen className="h-5 w-5" />
          Sage
        </Link>
        <nav className="mt-8 grid gap-1">
          {navItems.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
      </aside>
      <div className="md:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="px-2" aria-label="Open navigation menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="left-0 top-0 h-full w-80 max-w-[85vw] translate-x-0 translate-y-0 content-start rounded-none border-y-0 border-l-0 p-4">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-left">
                    <BookOpen className="h-5 w-5" />
                    Sage
                  </DialogTitle>
                </DialogHeader>
                <nav className="mt-6 grid gap-1">
                  {navItems.map((item) => (
                    <NavLink key={item.href} item={item} pathname={pathname} onNavigate={() => setMobileNavOpen(false)} />
                  ))}
                </nav>
                <div className="mt-6 space-y-4 border-t border-slate-200 pt-4">
                  <SpaceSwitcher className="flex-col items-stretch gap-3 [&_button]:w-full" selectTriggerClassName="w-full min-w-0" />
                  <Button variant="outline" className="w-full justify-center" onClick={handleSignOut}>Sign out</Button>
                </div>
              </DialogContent>
            </Dialog>
            <span className="font-semibold">Sage</span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <div className="hidden items-center gap-3 md:flex">
              <SpaceSwitcher />
              <Button variant="outline" size="sm" onClick={handleSignOut}>Sign out</Button>
            </div>
          </div>
        </header>
        <main className="p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function NavLink({
  item,
  pathname,
  onNavigate,
}: {
  item: {href: string; label: string; icon: typeof BookOpen};
  pathname: string;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950',
        active && 'bg-slate-900 text-white hover:bg-slate-900 hover:text-white dark:text-neutral-950 dark:hover:text-neutral-950',
      )}
    >
      <Icon className="h-4 w-4" />
      {item.label}
    </Link>
  );
}
