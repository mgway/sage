'use client';

import {zodResolver} from '@hookform/resolvers/zod';
import {Trash2} from 'lucide-react';
import {useEffect, useRef, type KeyboardEvent} from 'react';
import {useFieldArray, useForm, type Resolver} from 'react-hook-form';
import {z} from 'zod';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {Textarea} from '@/components/ui/textarea';
import type {Recipe, RecipeWriteInput} from '@/lib/types';
import {NO_UNIT, UNITS, formatQuantity, parseQuantityInput, unitLabel} from '@/lib/units';

const ingredientSchema = z.object({
  quantity: z.string(),
  unit: z.string(),
  name: z.string(),
  note: z.string(),
});

const stepSchema = z.object({text: z.string()});

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  servings: z.string(),
  prepMinutes: z.string(),
  cookMinutes: z.string(),
  notes: z.string(),
  source: z.string(),
  tags: z.string(),
  ingredients: z.array(ingredientSchema),
  steps: z.array(stepSchema),
});

type FormValues = z.infer<typeof schema>;

const emptyIngredient = {quantity: '', unit: NO_UNIT, name: '', note: ''};

export function RecipeForm({
  initialValue,
  draft,
  disabled,
  submitting,
  onSubmit,
  onDiscard,
}: {
  initialValue?: Recipe | null;
  draft?: boolean;
  disabled?: boolean;
  submitting?: boolean;
  onSubmit: (values: RecipeWriteInput) => Promise<void>;
  onDiscard?: () => Promise<void>;
}) {
  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      title: initialValue?.title ?? '',
      servings: initialValue?.servings?.toString() ?? '',
      prepMinutes: initialValue?.prepMinutes?.toString() ?? '',
      cookMinutes: initialValue?.cookMinutes?.toString() ?? '',
      notes: initialValue?.notes ?? '',
      source: initialValue?.source ?? '',
      tags: initialValue?.tags.join(', ') ?? '',
      ingredients: initialValue?.ingredients.length
        ? initialValue.ingredients.map((ingredient) => ({
            quantity: formatQuantity(ingredient.quantity) || (ingredient.quantity ?? ''),
            unit: ingredient.unit || NO_UNIT,
            name: ingredient.name,
            note: ingredient.note ?? '',
          }))
        : [emptyIngredient],
      steps: initialValue?.steps.length
        ? initialValue.steps.map((step) => ({text: step.text}))
        : [{text: ''}],
    },
  });
  const ingredients = useFieldArray({control: form.control, name: 'ingredients'});
  const steps = useFieldArray({control: form.control, name: 'steps'});
  const pendingFocus = useRef<'ingredient' | 'step' | null>(null);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) {
      return;
    }
    pendingFocus.current = null;
    const selector = target === 'ingredient' ? '[data-ingredient-index]' : '[data-step-index]';
    const fieldSelector = target === 'ingredient' ? 'input' : 'textarea';
    const rows = document.querySelectorAll<HTMLElement>(selector);
    rows[rows.length - 1]?.querySelector<HTMLElement>(fieldSelector)?.focus();
  }, [ingredients.fields.length, steps.fields.length]);

  function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || disabled) {
      return;
    }
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const ingredientRow = target.closest('[data-ingredient-index]');
    if (ingredientRow && target instanceof HTMLInputElement) {
      event.preventDefault();
      const index = Number(ingredientRow.getAttribute('data-ingredient-index'));
      if (index === ingredients.fields.length - 1) {
        pendingFocus.current = 'ingredient';
        ingredients.append(emptyIngredient);
      }
      return;
    }
    const stepRow = target.closest('[data-step-index]');
    if (stepRow && target instanceof HTMLTextAreaElement) {
      event.preventDefault();
      const index = Number(stepRow.getAttribute('data-step-index'));
      if (index === steps.fields.length - 1) {
        pendingFocus.current = 'step';
        steps.append({text: ''});
      }
      return;
    }
    if (target instanceof HTMLInputElement && target.type !== 'button' && target.type !== 'submit') {
      event.preventDefault();
    }
  }

  async function handleSubmit(values: FormValues, event?: {nativeEvent?: unknown}) {
    const nativeEvent = event?.nativeEvent;
    const submitter = nativeEvent instanceof SubmitEvent ? nativeEvent.submitter : null;
    const action = submitter instanceof HTMLButtonElement && submitter.dataset.action === 'draft' ? 'draft' : 'publish';
    const ingredientRows = values.ingredients.filter((row) => row.name.trim() || row.quantity.trim() || row.note.trim() || (row.unit && row.unit !== NO_UNIT));
    const incomplete = ingredientRows.find((row) => !row.name.trim());
    if (incomplete) {
      form.setError('ingredients', {message: 'Every ingredient needs a name'});
      return;
    }
    const parsedIngredients = [];
    for (const row of ingredientRows) {
      const quantity = parseQuantityInput(row.quantity);
      if (quantity === undefined) {
        form.setError('ingredients', {message: 'Quantities must be a number or a fraction, such as 1/2'});
        return;
      }
      parsedIngredients.push({
        name: row.name.trim(),
        quantity,
        unit: row.unit && row.unit !== NO_UNIT ? row.unit : null,
        note: row.note.trim() || null,
      });
    }
    const servings = optionalWholeNumber(values.servings);
    const prepMinutes = optionalWholeNumber(values.prepMinutes);
    const cookMinutes = optionalWholeNumber(values.cookMinutes);
    if (servings === undefined || prepMinutes === undefined || cookMinutes === undefined) {
      form.setError('servings', {message: 'Times and servings must be positive whole numbers'});
      return;
    }
    const payload: RecipeWriteInput = {
      title: values.title.trim(),
      servings,
      prepMinutes,
      cookMinutes,
      notes: values.notes.trim() || null,
      source: values.source.trim() || null,
      tags: values.tags.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean),
      ingredients: parsedIngredients,
      steps: values.steps.map((step) => step.text.trim()).filter(Boolean).map((text) => ({text})),
      draft: action === 'draft',
    };
    await onSubmit(payload);
  }

  return (
    <form id="recipe-form" onSubmit={form.handleSubmit(handleSubmit)} onKeyDown={onFormKeyDown} className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" disabled={disabled} {...form.register('title')} />
          {form.formState.errors.title ? <p className="text-sm text-red-600">{form.formState.errors.title.message}</p> : null}
        </div>
        <NumberField id="servings" label="Servings" disabled={disabled} register={form.register('servings')} />
        <div className="space-y-2">
          <Label htmlFor="tags">Tags</Label>
          <Input id="tags" disabled={disabled} placeholder="soup, weeknight" {...form.register('tags')} />
        </div>
        <div className="grid grid-cols-2 gap-4 md:col-span-2">
          <NumberField id="prepMinutes" label="Prep minutes" disabled={disabled} register={form.register('prepMinutes')} />
          <NumberField id="cookMinutes" label="Cook minutes" disabled={disabled} register={form.register('cookMinutes')} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="source">Source</Label>
          <Input id="source" disabled={disabled} {...form.register('source')} />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="notes">Notes</Label>
          <Textarea id="notes" disabled={disabled} {...form.register('notes')} />
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Ingredients</h2>
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => ingredients.append(emptyIngredient)}>
            Add ingredient
          </Button>
        </div>
        {form.formState.errors.ingredients?.message ? (
          <p className="text-sm text-red-600">{form.formState.errors.ingredients.message}</p>
        ) : null}
        <div className="space-y-3">
          {ingredients.fields.map((field, index) => (
            <div key={field.id} data-ingredient-index={index} className="grid gap-2 rounded-md border border-slate-200 bg-white p-3 md:grid-cols-[6rem_8rem_1fr_1fr_auto]">
              <Input aria-label="Quantity" placeholder="Qty" disabled={disabled} {...form.register(`ingredients.${index}.quantity`)} />
              <Select
                value={form.watch(`ingredients.${index}.unit`) || NO_UNIT}
                onValueChange={(value) => form.setValue(`ingredients.${index}.unit`, value)}
                disabled={disabled}
              >
                <SelectTrigger aria-label="Unit">
                  <SelectValue placeholder="Unit" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_UNIT}>No unit</SelectItem>
                  {UNITS.map((unit) => (
                    <SelectItem key={unit} value={unit}>{unitLabel(unit, '2')}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input aria-label="Ingredient name" placeholder="Name" disabled={disabled} {...form.register(`ingredients.${index}.name`)} />
              <Input aria-label="Preparation note" placeholder="Preparation" disabled={disabled} {...form.register(`ingredients.${index}.note`)} />
              <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label="Remove ingredient" disabled={disabled} onClick={() => ingredients.remove(index)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Steps</h2>
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => steps.append({text: ''})}>
            Add step
          </Button>
        </div>
        <div className="space-y-3">
          {steps.fields.map((field, index) => (
            <div key={field.id} data-step-index={index} className="flex gap-2">
              <Textarea aria-label={`Step ${index + 1}`} disabled={disabled} {...form.register(`steps.${index}.text`)} />
              <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label="Remove step" disabled={disabled} onClick={() => steps.remove(index)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      </section>

      {form.formState.errors.servings ? <p className="text-sm text-red-600">{form.formState.errors.servings.message}</p> : null}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" data-action="publish" disabled={disabled || submitting}>
          {draft ? 'Save recipe' : initialValue ? 'Save' : 'Create recipe'}
        </Button>
        {draft ? (
          <Button type="submit" variant="outline" data-action="draft" disabled={disabled || submitting}>
            Save draft
          </Button>
        ) : null}
        {onDiscard ? (
          <Button type="button" variant="destructive" disabled={disabled || submitting} onClick={() => void onDiscard()}>
            Discard draft
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function NumberField({
  id,
  label,
  disabled,
  register,
}: {
  id: string;
  label: string;
  disabled?: boolean;
  register: ReturnType<ReturnType<typeof useForm<FormValues>>['register']>;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} inputMode="numeric" disabled={disabled} {...register} />
    </div>
  );
}

function optionalWholeNumber(value: string): number | null | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (!/^[1-9]\d*$/.test(trimmed)) {
    return undefined;
  }
  return Number(trimmed);
}
