'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2, Plus, Target } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  createGoalSchema,
  goalTypeEnum,
  frequencyEnum,
  goalCategoryEnum,
  GOAL_TYPE_LABELS,
  FREQUENCY_LABELS,
  GOAL_CATEGORY_LABELS,
  type CreateGoalInput,
} from '@/lib/validators/goals';

const TYPE_OPTIONS = goalTypeEnum.options;
const FREQUENCY_OPTIONS = frequencyEnum.options;
const CATEGORY_OPTIONS = goalCategoryEnum.options;

const COLOR_OPTIONS = [
  '#10B981',
  '#38BDF8',
  '#A78BFA',
  '#F472B6',
  '#FBBF24',
  '#F87171',
  '#34D399',
  '#818CF8',
];

const ICON_OPTIONS = [
  'Target',
  'Flame',
  'Moon',
  'Shield',
  'BookOpen',
  'Timer',
  'Sunrise',
  'TrendingUp',
];

interface GoalFormProps {
  mode: 'create' | 'edit';
  initialValues?: Partial<CreateGoalInput>;
  goalId?: string;
  onClose?: () => void;
}

export function GoalForm({ mode, initialValues, goalId, onClose }: GoalFormProps) {
  const router = useRouter();
  const [submitting, setSubmitting] = React.useState(false);

  const form = useForm<CreateGoalInput>({
    resolver: zodResolver(createGoalSchema),
    defaultValues: {
      title: initialValues?.title ?? '',
      description: initialValues?.description ?? '',
      type: initialValues?.type ?? 'BOOLEAN',
      target: initialValues?.target ?? null,
      unit: initialValues?.unit ?? null,
      frequency: initialValues?.frequency ?? 'DAILY',
      category: initialValues?.category ?? 'PROCESS',
      successCriteria: initialValues?.successCriteria ?? '',
      color: initialValues?.color ?? '#10B981',
      icon: initialValues?.icon ?? 'Target',
    },
  });

  const type = form.watch('type');
  const needsTarget = type !== 'BOOLEAN';

  async function onSubmit(values: CreateGoalInput) {
    setSubmitting(true);
    try {
      const url = mode === 'create' ? '/api/goals' : `/api/goals/${goalId}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to save goal');
      }
      toast.success(mode === 'create' ? 'Goal created' : 'Goal updated');
      onClose?.();
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Goal title</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Sleep 7+ hours before trading" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="Why does this goal exist? What behavior does it enforce?"
                  className="resize-none"
                  rows={2}
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormDescription>Optional but future-you will thank you.</FormDescription>
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {TYPE_OPTIONS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {GOAL_TYPE_LABELS[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="frequency"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Frequency</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {FREQUENCY_OPTIONS.map((f) => (
                      <SelectItem key={f} value={f}>
                        {FREQUENCY_LABELS[f]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {needsTarget ? (
          <div className="grid grid-cols-2 gap-3">
            <FormField
              control={form.control}
              name="target"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Target</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="0.01"
                      min={0}
                      placeholder="e.g. 7"
                      {...field}
                      value={field.value ?? ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        field.onChange(v === '' ? null : Number(v));
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="unit"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unit</FormLabel>
                  <FormControl>
                    <Input placeholder="hours, %, trades" {...field} value={field.value ?? ''} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        ) : null}

        <FormField
          control={form.control}
          name="category"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select value={field.value} onValueChange={field.onChange}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {CATEGORY_OPTIONS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {GOAL_CATEGORY_LABELS[c]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="successCriteria"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Success criteria</FormLabel>
              <FormControl>
                <Input
                  placeholder="e.g. 30 consecutive days of 7+ hours"
                  {...field}
                  value={field.value ?? ''}
                />
              </FormControl>
              <FormDescription>How will you know it's done?</FormDescription>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="color"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Color</FormLabel>
              <FormControl>
                <div className="flex flex-wrap gap-2">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => field.onChange(color)}
                      className={cn(
                        'h-7 w-7 rounded-full border-2 transition-all',
                        field.value === color
                          ? 'border-white scale-110'
                          : 'border-transparent hover:scale-105',
                      )}
                      style={{ backgroundColor: color }}
                      aria-label={`Color ${color}`}
                    />
                  ))}
                </div>
              </FormControl>
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="icon"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Icon</FormLabel>
              <FormControl>
                <Select value={field.value ?? 'Target'} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ICON_OPTIONS.map((icon) => (
                      <SelectItem key={icon} value={icon}>
                        {icon}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
            </FormItem>
          )}
        />

        <div className="flex items-center justify-end gap-2 pt-2">
          {onClose ? (
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          ) : null}
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : mode === 'create' ? (
              <Plus className="h-4 w-4" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {mode === 'create' ? 'Create goal' : 'Save changes'}
          </Button>
        </div>
      </form>
    </Form>
  );
}

interface GoalFormDialogProps {
  mode?: 'create' | 'edit';
  initialValues?: Partial<CreateGoalInput>;
  goalId?: string;
  trigger?: React.ReactNode;
}

export function GoalFormDialog({
  mode = 'create',
  initialValues,
  goalId,
  trigger,
}: GoalFormDialogProps) {
  const [open, setOpen] = React.useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus className="h-4 w-4" />
            New goal
          </Button>
        )}
      </DialogTrigger>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            {mode === 'create' ? 'Create process goal' : 'Edit goal'}
          </DialogTitle>
        </DialogHeader>
        <GoalForm
          mode={mode}
          initialValues={initialValues}
          goalId={goalId}
          onClose={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
