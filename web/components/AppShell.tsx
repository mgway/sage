'use client';

import {useQuery} from '@apollo/client/react';
import {signOut} from 'aws-amplify/auth';
import {BookOpen, Menu, ShoppingCart, UtensilsCrossed} from 'lucide-react';
import Link from 'next/link';
import {usePathname, useRouter} from 'next/navigation';
import {useState} from 'react';
import {AccountMenu} from './AccountMenu';
import {KeepAwakeButton} from './KeepAwakeButton';
import {QuickAddGroceryButton} from './QuickAddGroceryButton';
import {SpaceSwitcher} from './SpaceSwitcher';
import {ThemeToggle} from './ThemeToggle';
import {Button} from './ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger} from './ui/dialog';
import {groceryListPath, isGroceryListPath, routeIdFromPath} from '@/lib/appRoutes';
import {browserPathname} from '@/lib/useRouteId';
import {GROCERY_LISTS_QUERY} from '@/lib/graphqlDocuments';
import {useSpace} from '@/lib/space';
import type {GroceryListSummary} from '@/lib/types';
import {cn} from '@/lib/utils';

const navItems = [
  {href: '/menu', label: 'Menu', icon: UtensilsCrossed},
  {href: '/recipes', label: 'Recipes', icon: BookOpen},
  {href: '/grocery', label: 'Grocery', icon: ShoppingCart},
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
      <aside className="app-chrome fixed inset-y-0 left-0 hidden w-64 flex-col overflow-hidden border-r border-slate-200 bg-white p-4 md:flex">
        <Link href="/recipes" className="flex items-center gap-2 text-lg font-semibold text-slate-950">
          <SageMark />
          Sage
        </Link>
        <nav className="mt-8 grid min-h-0 flex-1 content-start gap-1 overflow-y-auto">
          <SideNav pathname={pathname} />
        </nav>
        <div className="mt-4 shrink-0 border-t border-slate-200 pt-4">
          <SpaceSwitcher className="flex-col items-stretch gap-3 [&_button]:w-full" selectTriggerClassName="w-full min-w-0" />
        </div>
      </aside>
      <div className="app-frame md:pl-64">
        <header className="app-chrome sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-8">
          <div className="flex items-center gap-3 md:hidden">
            <Dialog open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="px-2" aria-label="Open navigation menu">
                  <Menu className="h-5 w-5" />
                </Button>
              </DialogTrigger>
              <DialogContent className="left-0 top-0 flex h-full w-80 max-w-[85vw] translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-y-0 border-l-0 p-4">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-left">
                    <SageMark />
                    Sage
                  </DialogTitle>
                </DialogHeader>
                <nav className="mt-6 grid min-h-0 flex-1 content-start gap-1 overflow-y-auto">
                  <SideNav pathname={pathname} onNavigate={() => setMobileNavOpen(false)} />
                </nav>
                <div className="mt-4 shrink-0 space-y-4 border-t border-slate-200 pt-4">
                  <SpaceSwitcher className="flex-col items-stretch gap-3 [&_button]:w-full" selectTriggerClassName="w-full min-w-0" onNavigate={() => setMobileNavOpen(false)} />
                  <ThemeToggle showLabel />
                  <AccountMenu fullWidth menuPlacement="up" onSignOut={() => void handleSignOut()} onNavigate={() => setMobileNavOpen(false)} />
                </div>
              </DialogContent>
            </Dialog>
            <span className="flex items-center gap-2 font-semibold">
              <SageMark />
              Sage
            </span>
          </div>
          <div className="hidden md:block" />
          <div className="flex items-center gap-2">
            <KeepAwakeButton />
            <QuickAddGroceryButton />
            <div className="hidden items-center gap-3 md:flex">
              <ThemeToggle />
              <AccountMenu onSignOut={() => void handleSignOut()} />
            </div>
          </div>
        </header>
        <main className="app-main p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}

function SageMark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icon-192.png" alt="" width={24} height={24} className="h-6 w-6" />
  );
}

function SideNav({pathname, onNavigate}: {pathname: string; onNavigate?: () => void}) {
  return (
    <>
      {navItems.map((item) => (
        <div key={item.href}>
          <NavLink item={item} pathname={pathname} onNavigate={onNavigate} />
          {item.href === '/grocery' ? (
            <GroceryListLinks pathname={pathname} onNavigate={onNavigate} />
          ) : null}
        </div>
      ))}
    </>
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
  const path = pathname.replace(/\/+$/, '') || '/';
  const active = item.href === '/grocery'
    ? path === '/grocery'
    : path === item.href || path.startsWith(`${item.href}/`);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={cn(
        'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-950',
        active && 'bg-sage-700 text-white hover:bg-sage-700 hover:text-white',
      )}
    >
      <Icon className="h-4 w-4" />
      {item.label}
    </Link>
  );
}

function GroceryListLinks({pathname, onNavigate}: {pathname: string; onNavigate?: () => void}) {
  const {selectedSpaceId} = useSpace();
  const {data} = useQuery<{groceryLists: GroceryListSummary[]}>(GROCERY_LISTS_QUERY, {
    variables: {spaceId: selectedSpaceId ?? ''},
    skip: !selectedSpaceId,
  });
  const lists = data?.groceryLists ?? [];
  if (lists.length === 0) {
    return null;
  }
  const listPath = browserPathname(pathname);
  const onListPage = isGroceryListPath(listPath);
  const currentId = routeIdFromPath(listPath, '/grocery/list');
  return (
    <ul className="mt-1 grid gap-0.5 pl-7">
      {lists.map((list) => {
        const active = onListPage && currentId === list.id;
        return (
          <li key={list.id}>
            <Link
              href={groceryListPath(list.id)}
              title={list.name}
              onClick={onNavigate}
              className={cn(
                'block truncate rounded-md px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-950',
                active && 'bg-sage-700 text-white hover:bg-sage-700 hover:text-white',
              )}
            >
              {list.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
