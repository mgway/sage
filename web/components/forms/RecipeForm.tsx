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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';
import {zodResolver} from '@hookform/resolvers/zod';
import {GripVertical, Trash2} from 'lucide-react';
import {useEffect, useRef, type KeyboardEvent} from 'react';
import {useFieldArray, useForm, type Resolver, type UseFormRegister, type UseFormSetValue, type UseFormWatch} from 'react-hook-form';
import {z} from 'zod';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from '@/components/ui/select';
import {Textarea} from '@/components/ui/textarea';
import {formatDuration, parseDurationMinutes} from '@/lib/duration';
import type {Recipe, RecipeWriteInput} from '@/lib/types';
import {NO_UNIT, UNITS, formatQuantity, parseQuantityInput, unitLabel} from '@/lib/units';

const ingredientSchema = z.object({
  section: z.boolean().default(false),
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

const emptyIngredient = {section: false, quantity: '', unit: NO_UNIT, name: '', note: ''};
const emptySection = {section: true, quantity: '', unit: NO_UNIT, name: '', note: ''};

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
      prepMinutes: formatDuration(initialValue?.prepMinutes),
      cookMinutes: formatDuration(initialValue?.cookMinutes),
      notes: initialValue?.notes ?? '',
      source: initialValue?.source ?? '',
      tags: initialValue?.tags.join(', ') ?? '',
      ingredients: initialValue?.ingredients.length
        ? [...initialValue.ingredients]
            .sort((left, right) => left.position - right.position)
            .map((ingredient) => ({
              section: Boolean(ingredient.section),
              quantity: ingredient.section ? '' : formatQuantity(ingredient.quantity) || (ingredient.quantity ?? ''),
              unit: ingredient.section ? NO_UNIT : (ingredient.unit || NO_UNIT),
              name: ingredient.name,
              note: ingredient.section ? '' : (ingredient.note ?? ''),
            }))
        : [emptyIngredient],
      steps: initialValue?.steps.length
        ? [...initialValue.steps]
            .sort((left, right) => left.position - right.position)
            .map((step) => ({text: step.text}))
        : [{text: ''}],
    },
  });
  const ingredients = useFieldArray({control: form.control, name: 'ingredients'});
  const steps = useFieldArray({control: form.control, name: 'steps'});
  const pendingFocus = useRef<'ingredient' | 'step' | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {activationConstraint: {distance: 8}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}),
  );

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

  function onIngredientDragEnd(event: DragEndEvent) {
    const {active, over} = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = ingredients.fields.findIndex((field) => field.id === active.id);
    const newIndex = ingredients.fields.findIndex((field) => field.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    ingredients.move(oldIndex, newIndex);
  }

  function onStepDragEnd(event: DragEndEvent) {
    const {active, over} = event;
    if (!over || active.id === over.id) {
      return;
    }
    const oldIndex = steps.fields.findIndex((field) => field.id === active.id);
    const newIndex = steps.fields.findIndex((field) => field.id === over.id);
    if (oldIndex < 0 || newIndex < 0) {
      return;
    }
    steps.move(oldIndex, newIndex);
  }

  async function handleSubmit(values: FormValues, event?: {nativeEvent?: unknown}) {
    const nativeEvent = event?.nativeEvent;
    const submitter = nativeEvent instanceof SubmitEvent ? nativeEvent.submitter : null;
    const action = submitter instanceof HTMLButtonElement && submitter.dataset.action === 'draft' ? 'draft' : 'publish';
    const ingredientRows = values.ingredients.filter((row) => {
      if (row.section) {
        return Boolean(row.name.trim());
      }
      return row.name.trim() || row.quantity.trim() || row.note.trim() || (row.unit && row.unit !== NO_UNIT);
    });
    const incomplete = ingredientRows.find((row) => !row.name.trim());
    if (incomplete) {
      form.setError('ingredients', {message: 'Every ingredient and section needs a name'});
      return;
    }
    const parsedIngredients = [];
    for (const row of ingredientRows) {
      if (row.section) {
        parsedIngredients.push({
          name: row.name.trim(),
          quantity: null,
          unit: null,
          note: null,
          section: true,
        });
        continue;
      }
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
        section: false,
      });
    }
    const servings = optionalWholeNumber(values.servings);
    const prepMinutes = parseDurationMinutes(values.prepMinutes);
    const cookMinutes = parseDurationMinutes(values.cookMinutes);
    if (servings === undefined) {
      form.setError('servings', {message: 'Servings must be a positive whole number'});
      return;
    }
    if (prepMinutes === undefined || cookMinutes === undefined) {
      form.setError('servings', {message: 'Times must be minutes or a duration, such as 45 or 1h 30m'});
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
          <div className="space-y-2">
            <Label htmlFor="prepMinutes">Prep time</Label>
            <Input id="prepMinutes" placeholder="30m or 1h 30m" disabled={disabled} {...form.register('prepMinutes')} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cookMinutes">Cook time</Label>
            <Input id="cookMinutes" placeholder="45m or 2h" disabled={disabled} {...form.register('cookMinutes')} />
          </div>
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Ingredients</h2>
          <IngredientAddButtons
            disabled={disabled}
            onAddSection={() => ingredients.append(emptySection)}
            onAddIngredient={() => ingredients.append(emptyIngredient)}
          />
        </div>
        {form.formState.errors.ingredients?.message ? (
          <p className="text-sm text-red-600">{form.formState.errors.ingredients.message}</p>
        ) : null}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onIngredientDragEnd}>
          <SortableContext items={ingredients.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {ingredients.fields.map((field, index) => (
                <SortableIngredientRow
                  key={field.id}
                  id={field.id}
                  index={index}
                  disabled={disabled}
                  register={form.register}
                  setValue={form.setValue}
                  watch={form.watch}
                  onRemove={() => ingredients.remove(index)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {ingredients.fields.length > 1 ? (
          <div className="flex justify-end">
            <IngredientAddButtons
              disabled={disabled}
              onAddSection={() => ingredients.append(emptySection)}
              onAddIngredient={() => ingredients.append(emptyIngredient)}
            />
          </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Steps</h2>
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => steps.append({text: ''})}>
            Add step
          </Button>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onStepDragEnd}>
          <SortableContext items={steps.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-3">
              {steps.fields.map((field, index) => (
                <SortableStepRow
                  key={field.id}
                  id={field.id}
                  index={index}
                  disabled={disabled}
                  register={form.register}
                  onRemove={() => steps.remove(index)}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
        {steps.fields.length > 1 ? (
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => steps.append({text: ''})}>
              Add step
            </Button>
          </div>
        ) : null}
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

function IngredientAddButtons({
  disabled,
  onAddSection,
  onAddIngredient,
}: {
  disabled?: boolean;
  onAddSection: () => void;
  onAddIngredient: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onAddSection}>
        Add section
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={onAddIngredient}>
        Add ingredient
      </Button>
    </div>
  );
}

function SortableIngredientRow({
  id,
  index,
  disabled,
  register,
  setValue,
  watch,
  onRemove,
}: {
  id: string;
  index: number;
  disabled?: boolean;
  register: UseFormRegister<FormValues>;
  setValue: UseFormSetValue<FormValues>;
  watch: UseFormWatch<FormValues>;
  onRemove: () => void;
}) {
  const {attributes, listeners, setNodeRef, transform, transition} = useSortable({id, disabled});
  const section = watch(`ingredients.${index}.section`);
  return (
    <div
      ref={setNodeRef}
      style={{transform: CSS.Transform.toString(transform), transition}}
      data-ingredient-index={index}
      className={section
        ? 'flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-3'
        : 'grid gap-2 rounded-md border border-slate-200 bg-white p-3 md:grid-cols-[auto_6rem_8rem_1fr_1fr_auto]'}
    >
      <button type="button" className="cursor-grab px-1 text-slate-400 disabled:cursor-default" aria-label={`Reorder ${section ? 'section' : 'ingredient'}`} disabled={disabled} {...attributes} {...listeners}>
        <GripVertical className="h-4 w-4" />
      </button>
      {section ? (
        <Input className="min-w-0 flex-1 font-medium" aria-label="Section name" placeholder="Section name" disabled={disabled} {...register(`ingredients.${index}.name`)} />
      ) : (
        <>
          <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2 md:contents">
            <Input aria-label="Quantity" placeholder="Qty" disabled={disabled} {...register(`ingredients.${index}.quantity`)} />
            <Select
              value={watch(`ingredients.${index}.unit`) || NO_UNIT}
              onValueChange={(value) => setValue(`ingredients.${index}.unit`, value)}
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
          </div>
          <Input aria-label="Ingredient name" placeholder="Name" disabled={disabled} {...register(`ingredients.${index}.name`)} />
          <Input aria-label="Preparation note" placeholder="Preparation" disabled={disabled} {...register(`ingredients.${index}.note`)} />
        </>
      )}
      <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label={section ? 'Remove section' : 'Remove ingredient'} disabled={disabled} onClick={onRemove}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
  );
}

function SortableStepRow({
  id,
  index,
  disabled,
  register,
  onRemove,
}: {
  id: string;
  index: number;
  disabled?: boolean;
  register: UseFormRegister<FormValues>;
  onRemove: () => void;
}) {
  const {attributes, listeners, setNodeRef, transform, transition} = useSortable({id, disabled});
  return (
    <div
      ref={setNodeRef}
      style={{transform: CSS.Transform.toString(transform), transition}}
      data-step-index={index}
      className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-3"
    >
      <button type="button" className="mt-2 cursor-grab px-1 text-slate-400 disabled:cursor-default" aria-label="Reorder step" disabled={disabled} {...attributes} {...listeners}>
        <GripVertical className="h-4 w-4" />
      </button>
      <Textarea className="min-w-0 flex-1" aria-label={`Step ${index + 1}`} disabled={disabled} {...register(`steps.${index}.text`)} />
      <Button type="button" variant="ghost" size="sm" className="px-2 text-red-700 hover:text-red-800" aria-label="Remove step" disabled={disabled} onClick={onRemove}>
        <Trash2 className="h-4 w-4" />
      </Button>
    </div>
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
