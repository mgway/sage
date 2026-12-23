import {cn} from '@/lib/utils';

export function RecipeTags({tags, className}: {tags: string[]; className?: string}) {
  if (tags.length === 0) {
    return null;
  }
  const sorted = [...tags].sort((left, right) => left.localeCompare(right));
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)}>
      {sorted.map((tag) => (
        <li key={tag} className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700">
          {tag}
        </li>
      ))}
    </ul>
  );
}
