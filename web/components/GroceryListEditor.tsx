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
import {GripVertical} from 'lucide-react';
import {useEffect, useState} from 'react';
import {GroceryItemForm, type GroceryItemFormValues} from '@/components/forms/GroceryItemForm';
import {Button} from '@/components/ui/button';
import {Dialog, DialogContent, DialogHeader, DialogTitle} from '@/components/ui/dialog';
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

export function GroceryListEditor({spaceId, listId, items}: {spaceId: string; listId: string; items: GroceryItem[]}) {
  const [rows, setRows] = useState(items);
  const [editing, setEditing] = useState<GroceryItem | null>(null);
  const [error, setError] = useState<string | null>(null);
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
    setRows([...items].sort((left, right) => left.position - right.position));
  }, [items]);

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
    setRows(next);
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

  const checkedCount = rows.filter((row) => row.checked).length;

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 font-medium">Add an item</h2>
        <GroceryItemForm submitLabel="Add" onSubmit={add} />
      </div>
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{rows.length} items</p>
        <Button type="button" variant="outline" size="sm" disabled={checkedCount === 0} onClick={() => void clearChecked({variables: {spaceId, listId}})}>
          Clear checked
        </Button>
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {rows.length === 0 ? <p className="text-sm text-slate-500">This list is empty.</p> : null}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={(event) => void onDragEnd(event)}>
        <SortableContext items={rows.map((row) => row.id)} strategy={verticalListSortingStrategy}>
          <ul className="space-y-2">
            {rows.map((item) => (
              <SortableGroceryRow
                key={item.id}
                item={item}
                onChecked={(checked) => void modifyItem({
                  variables: {
                    spaceId,
                    listId,
                    itemId: item.id,
                    name: item.name,
                    note: item.note ?? null,
                    quantity: item.quantity ?? null,
                    unit: item.unit ?? null,
                    checked,
                  },
                })}
                onEdit={() => setEditing(item)}
                onDelete={() => void deleteItem({variables: {spaceId, listId, itemId: item.id}})}
              />
            ))}
          </ul>
        </SortableContext>
      </DndContext>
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
    </div>
  );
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
        className="size-6 shrink-0 accent-slate-900"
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
      <Button type="button" variant="outline" size="sm" onClick={onEdit}>Edit</Button>
      <Button type="button" variant="ghost" size="sm" onClick={onDelete}>Delete</Button>
    </li>
  );
}
