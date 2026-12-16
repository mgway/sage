'use client';

import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import {X} from 'lucide-react';
import {useState, type MouseEvent, type ReactNode} from 'react';
import {Button} from './ui/button';
import {Input} from './ui/input';
import {Table, TableBody, TableCell, TableHead, TableHeader, TableRow} from './ui/table';

type DataTableProps<TData, TValue> = {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  toolbarEnd?: ReactNode;
  isLoading?: boolean;
  emptyMessage?: string;
  loadingMessage?: string;
  enableSorting?: boolean;
  showSearch?: boolean;
  onRowClick?: (row: TData) => void;
};

function rowClickShouldIgnore(event: MouseEvent<HTMLTableRowElement>): boolean {
  const target = event.target as HTMLElement | null;
  if (!target) {
    return true;
  }
  return Boolean(target.closest('button, a, input, textarea, select, label, [role="button"]'));
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchPlaceholder = 'Search...',
  searchValue,
  onSearchChange,
  toolbarEnd,
  isLoading = false,
  emptyMessage = 'No results.',
  loadingMessage = 'Loading...',
  enableSorting = true,
  showSearch = true,
  onRowClick,
}: DataTableProps<TData, TValue>) {
  const serverSearch = onSearchChange != null;
  const [internalFilter, setInternalFilter] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const globalFilter = serverSearch ? (searchValue ?? '') : internalFilter;

  const table = useReactTable({
    data,
    columns,
    state: {
      globalFilter: serverSearch || !showSearch ? '' : globalFilter,
      sorting,
    },
    onGlobalFilterChange: serverSearch ? undefined : setInternalFilter,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: serverSearch || !showSearch ? undefined : getFilteredRowModel(),
    getSortedRowModel: enableSorting ? getSortedRowModel() : undefined,
  });

  return (
    <div className="space-y-4">
      {showSearch || toolbarEnd ? (
        <div className="flex flex-wrap items-end gap-4">
          {showSearch ? (
            <div className="relative w-full max-w-sm">
              <Input
                value={globalFilter}
                onChange={(event) => {
                  const next = event.target.value;
                  if (serverSearch) {
                    onSearchChange(next);
                  } else {
                    setInternalFilter(next);
                  }
                }}
                placeholder={searchPlaceholder}
                className="pr-9"
              />
              {globalFilter ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-10 px-2 text-slate-500 hover:text-slate-900"
                  aria-label="Clear search"
                  onClick={() => (serverSearch ? onSearchChange('') : setInternalFilter(''))}
                >
                  <X className="h-4 w-4" aria-hidden />
                </Button>
              ) : null}
            </div>
          ) : null}
          {toolbarEnd}
        </div>
      ) : null}
      <div className="rounded-md border border-slate-200 bg-white">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                  onClick={onRowClick
                    ? (event) => {
                        if (!rowClickShouldIgnore(event)) {
                          onRowClick(row.original);
                        }
                      }
                    : undefined}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-slate-500">
                  {isLoading ? loadingMessage : emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
