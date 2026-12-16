'use client';

import {zodResolver} from '@hookform/resolvers/zod';
import {useState, type FormEvent} from 'react';
import {useForm, type Resolver} from 'react-hook-form';
import {z} from 'zod';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {parseGroceryLine} from '@/lib/groceryLine';
import {NO_UNIT, UNITS, formatQuantity, parseQuantityInput, unitLabel} from '@/lib/units';

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  note: z.string(),
  quantity: z.string(),
  unit: z.string(),
});

type FormValues = z.infer<typeof schema>;

export type GroceryItemFormValues = {
  name: string;
  note: string | null;
  quantity: string | null;
  unit: string | null;
};

export function GroceryLineAddForm({
  disabled,
  onSubmit,
}: {
  disabled?: boolean;
  onSubmit: (values: GroceryItemFormValues) => Promise<void>;
}) {
  const [line, setLine] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseGroceryLine(line);
    if ('error' in parsed) {
      setError(parsed.error);
      return;
    }
    setError(null);
    await onSubmit(parsed);
    setLine('');
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="flex flex-wrap items-end gap-3">
      <div className="min-w-[16rem] flex-1 space-y-2">
        <Label htmlFor="grocery-line">Add an item</Label>
        <Input
          id="grocery-line"
          value={line}
          disabled={disabled}
          placeholder="1.5 lbs ground beef -- 80/20"
          onChange={(event) => setLine(event.target.value)}
        />
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>
      <Button type="submit" disabled={disabled || !line.trim()}>Add</Button>
    </form>
  );
}

export function GroceryItemForm({
  initialValue,
  submitLabel,
  disabled,
  onSubmit,
}: {
  initialValue?: {name?: string; note?: string | null; quantity?: string | null; unit?: string | null};
  submitLabel: string;
  disabled?: boolean;
  onSubmit: (values: GroceryItemFormValues) => Promise<void>;
}) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      name: initialValue?.name ?? '',
      note: initialValue?.note ?? '',
      quantity: formatQuantity(initialValue?.quantity) || (initialValue?.quantity ?? ''),
      unit: initialValue?.unit || NO_UNIT,
    },
  });

  async function handleSubmit(values: FormValues) {
    const quantity = parseQuantityInput(values.quantity);
    if (quantity === undefined) {
      form.setError('quantity', {message: 'Quantity must be a number or a fraction, such as 1/2'});
      return;
    }
    await onSubmit({
      name: values.name.trim(),
      note: values.note.trim() || null,
      quantity,
      unit: values.unit && values.unit !== NO_UNIT ? values.unit : null,
    });
    if (!initialValue) {
      form.reset({name: '', note: '', quantity: '', unit: NO_UNIT});
    }
  }

  return (
    <form onSubmit={form.handleSubmit(handleSubmit)} className="grid gap-3 md:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="grocery-name">Name</Label>
        <Input id="grocery-name" disabled={disabled} {...form.register('name')} />
        {form.formState.errors.name ? <p className="text-sm text-red-600">{form.formState.errors.name.message}</p> : null}
      </div>
      <div className="space-y-2">
        <Label htmlFor="grocery-note">Note</Label>
        <Input id="grocery-note" disabled={disabled} placeholder="Optional, not used when merging" {...form.register('note')} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="grocery-quantity">Quantity</Label>
        <Input id="grocery-quantity" disabled={disabled} {...form.register('quantity')} />
        {form.formState.errors.quantity ? <p className="text-sm text-red-600">{form.formState.errors.quantity.message}</p> : null}
      </div>
      <div className="space-y-2">
        <Label>Unit</Label>
        <Select value={form.watch('unit') || NO_UNIT} onValueChange={(value) => form.setValue('unit', value)} disabled={disabled}>
          <SelectTrigger aria-label="Unit">
            <SelectValue placeholder="No unit" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NO_UNIT}>No unit</SelectItem>
            {UNITS.map((unit) => (
              <SelectItem key={unit} value={unit}>{unitLabel(unit, '2')}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="md:col-span-2">
        <Button type="submit" disabled={disabled}>{submitLabel}</Button>
      </div>
    </form>
  );
}
