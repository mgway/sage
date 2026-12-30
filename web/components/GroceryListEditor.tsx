'use client';

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {useMutation} from '@apollo/client/react';
import {GripVertical, Pencil, Trash2} from 'lucide-react';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {GroceryItemForm, GroceryLineAddForm, type GroceryItemFormValues} from '@/components/forms/GroceryItemForm';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle} from '@/components/ui/dialog';
import {Label} from '@/components/ui/label';
import {
  ADD_GROCERY_ITEMS_MUTATION,
  CLEAR_CHECKED_GROCERY_ITEMS_MUTATION,
  DELETE_GROCERY_ITEM_MUTATION,
  GROCERY_LIST_QUERY,
  MODIFY_GROCERY_ITEM_MUTATION,
  REORDER_GROCERY_ITEMS_MUTATION,
} from '@/lib/graphqlDocuments';
import type {GroceryItem} from '@/lib/types';
import {formatAmount} from '@/lib/units';

let skipDeleteConfirmUntilReload = false;

export function GroceryListEditor({
  spaceId,
  listId,
  items,
  heading,
  actions,
}: {
  spaceId: string;
  listId: string;
  items: GroceryItem[];
  heading?: ReactNode;
  actions?: ReactNode;
}) {
  const [rows, setRows] = useState(items);
  const [editing, setEditing] = useState<GroceryItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<GroceryItem | null>(null);
  const [skipConfirmChecked, setSkipConfirmChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSaves, setPendingSaves] = useState(0);
  const rowsRef = useRef(rows);
  const pendingChecks = useRef(new Map<string, boolean>());
  const saveTails = useRef(new Map<string, Promise<void>>());
  const alive = useRef(true);
  const refetch = [{query: GROCERY_LIST_QUERY, variables: {spaceId, id: listId}}];
  const [addItems] = useMutation(ADD_GROCERY_ITEMS_MUTATION, {refetchQueries: refetch});
  const [modifyItem] = useMutation(MODIFY_GROCERY_ITEM_MUTATION, {refetchQueries: refetch});
  const [deleteItem] = useMutation(DELETE_GROCERY_ITEM_MUTATION, {refetchQueries: refetch});
  const [clearChecked] = useMutation(CLEAR_CHECKED_GROCERY_ITEMS_MUTATION, {refetchQueries: refetch});
  const [reorder] = useMutation(REORDER_GROCERY_ITEMS_MUTATION, {refetchQueries: refetch});
  const sensors = useSensors(
    useSensor(PointerSensor, {activationConstraint: {distance: 8}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
  );

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    const next = [...items]
      .sort((left, right) => left.position - right.position)
      .map((item) => pendingChecks.current.has(item.id)
        ? {...item, checked: pendingChecks.current.get(item.id) ?? item.checked}
        : item);
    rowsRef.current = next;
    setRows(next);
  }, [items]);

  function replaceRows(next: GroceryItem[]) {
    rowsRef.current = next;
    setRows(next);
  }

  function rememberPending(itemId: string, checked: boolean) {
    pendingChecks.current.set(itemId, checked);
    setPendingSaves(pendingChecks.current.size);
  }

  function forgetPending(itemId: string, checked: boolean) {
    if (pendingChecks.current.get(itemId) !== checked) {
      return;
    }
    pendingChecks.current.delete(itemId);
    setPendingSaves(pendingChecks.current.size);
  }

  function setChecked(itemId: string, checked: boolean) {
    replaceRows(rowsRef.current.map((row) => row.id === itemId ? {...row, checked} : row));
    rememberPending(itemId, checked);
    const previous = saveTails.current.get(itemId) ?? Promise.resolve();
    const next = previous.then(() => saveChecked(itemId), () => saveChecked(itemId));
    saveTails.current.set(itemId, next);
  }

  async function saveChecked(itemId: string) {
    let delay = 1_000;
    while (alive.current && pendingChecks.current.has(itemId)) {
      const checked = pendingChecks.current.get(itemId);
      const row = rowsRef.current.find((item) => item.id === itemId);
      if (checked === undefined || !row) {
        pendingChecks.current.delete(itemId);
        setPendingSaves(pendingChecks.current.size);
        return;
      }
      try {
        await modifyItem({
          variables: {
            spaceId,
            listId,
            itemId,
            name: row.name,
            note: row.note ?? null,
            quantity: row.quantity ?? null,
            unit: row.unit ?? null,
            checked,
          },
        });
        if (pendingChecks.current.get(itemId) !== checked) {
          delay = 1_000;
          continue;
        }
        forgetPending(itemId, checked);
        return;
      } catch {
        if (pendingChecks.current.get(itemId) !== checked) {
          delay = 1_000;
          continue;
        }
        await sleep(delay);
        delay = Math.min(delay * 2, 30_000);
      }
    }
  }

  async function onDragEnd(event: DragEndEvent) {
    const {active, over} = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = rows.findIndex((row) => row.id === active.id);
    const newIndex = rows.findIndex((row) => row.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    const next = arrayMove(rows, oldIndex, newIndex);
    replaceRows(next);
    setError(null);
    try {
      await reorder({variables: {spaceId, listId, itemIds: next.map((row) => row.id)}});
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the new order');
    }
  }

  async function add(values: GroceryItemFormValues) {
    setError(null);
    await addItems({variables: {spaceId, listId, items: [values]}});
  }

  async function saveEdit(values: GroceryItemFormValues) {
    if (!editing) {
      return;
    }
    await modifyItem({
      variables: {
        spaceId,
        listId,
        itemId: editing.id,
        name: values.name,
        note: values.note,
        quantity: values.quantity,
        unit: values.unit,
        checked: editing.checked,
      },
    });
    setEditing(null);
  }

  function requestDelete(item: GroceryItem) {
    if (skipDeleteConfirmUntilReload) {
      void deleteItem({variables: {spaceId, listId, itemId: item.id}});
      return;
    }
    setSkipConfirmChecked(false);
    setDeleteTarget(item);
  }

  function confirmDelete() {
    if (!deleteTarget) {
      return;
    }
    if (skipConfirmChecked) {
      skipDeleteConfirmUntilReload = true;
    }
    const itemId = deleteTarget.id;
    setDeleteTarget(null);
    void deleteItem({variables: {spaceId, listId, itemId}});
  }

  const checkedCount = rows.filter((row) => row.checked).length;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {heading}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={checkedCount === 0} onClick={() => void clearChecked({variables: {spaceId, listId}})}>
            Clear checked
          </Button>
          {actions}
        </div>
      </div>
      <div className="shrink-0 rounded-lg border border-slate-200 bg-white p-4">
        <GroceryLineAddForm onSubmit={add} />
      </div>
      {pendingSaves > 0 ? <p className="text-sm text-slate-500">Saving…</p> : null}
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {rows.length === 0 ? <p className="text-sm text-slate-500">This list is empty.</p> : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void onDragEnd(event)}>
          <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {rows.map((item) => (
                <SortableGroceryRow
                  key={item.id}
                  item={item}
                  onChecked={(checked) => setChecked(item.id, checked)}
                  onEdit={() => setEditing(item)}
                  onDelete={() => requestDelete(item)}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
      <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit item</DialogTitle>
          </DialogHeader>
          {editing ? (
            <GroceryItemForm
              key={editing.id}
              initialValue={editing}
              submitLabel="Save"
              onSubmit={saveEdit}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {deleteTarget?.name}?</DialogTitle>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <input
              id="skip-grocery-item-delete-confirm"
              type="checkbox"
              checked={skipConfirmChecked}
              className="size-4 shrink-0 accent-sage-700"
              onChange={(event) => setSkipConfirmChecked(event.target.checked)}
            />
            <Label htmlFor="skip-grocery-item-delete-confirm" className="font-normal">
              Don't ask for confirmation this session
            </Label>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button type="button" variant="destructive" onClick={confirmDelete}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function sleep(ms: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function SortableGroceryRow({
  item,
  onChecked,
  onEdit,
  onDelete,
}: {
  item: GroceryItem;
  onChecked: (checked: boolean) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const {attributes, listeners, setNodeRef, transform, transition} = useSortable({id: item.id});
  const amount = formatAmount(item.quantity, item.unit);
  return (
    <li
      ref={setNodeRef}
      style={{transform: CSS.Transform.toString(transform), transition}}
      className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-2"
    >
      <button type="button" className="cursor-grab px-1 text-slate-400" aria-label={`Reorder ${item.name}`} {...attributes} {...listeners}>
        <GripVertical className="h-4 w-4" />
      </button>
      <input
        type="checkbox"
        checked={item.checked}
        aria-label={`Check ${item.name}`}
        className="size-6 shrink-0 accent-sage-700"
        onChange={(event) => onChecked(event.target.checked)}
      />
      <div className="min-w-0 flex-1">
        <button
          type="button"
          className={`text-left ${item.checked ? 'text-slate-400 line-through' : 'text-slate-900'}`}
          onClick={() => onChecked(!item.checked)}
        >
          {amount ? <span className="mr-2 text-slate-500">{amount}</span> : null}
          {item.name}
        </button>
        {item.note ? <p className="truncate text-sm text-slate-500">{item.note}</p> : null}
      </div>
      <Button type="button" variant="ghost" size="sm" className="px-2" aria-label={`Edit ${item.name}`} onClick={onEdit}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label={`Delete ${item.name}`} onClick={onDelete}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </li>
  );
}
