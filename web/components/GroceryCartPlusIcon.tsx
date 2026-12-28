import {Plus, ShoppingCart} from 'lucide-react';
import {cn} from '@/lib/utils';

export function GroceryCartPlusIcon({className}: {className?: string}) {
  return (
    <span className={cn('relative inline-flex', className)} aria-hidden>
      <ShoppingCart className="h-full w-full" />
      <Plus className="absolute -right-1.5 -top-1 h-[60%] w-[60%]" strokeWidth={2.5} />
    </span>
  );
}
