'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, Plus, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

import { cn } from '@/lib/utils';
import { GlassCard } from '@/components/ui/glass';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getGoalIcon } from '@/components/goals/habit-tracker';
import {
  getTemplatesForAccount,
  getOpinionatedTemplates,
  type GoalTemplate,
} from '@/lib/goals/templates';

interface SmallAccountLibraryProps {
  accountBalance: number;
  existingGoalTitles?: string[];
  className?: string;
  opinionatedOnly?: boolean;
}

export function SmallAccountLibrary({
  accountBalance,
  existingGoalTitles = [],
  className,
  opinionatedOnly = false,
}: SmallAccountLibraryProps) {
  const router = useRouter();
  const [adding, setAdding] = React.useState<string | null>(null);
  const [added, setAdded] = React.useState<Set<string>>(new Set(existingGoalTitles));

  const templates = opinionatedOnly
    ? getOpinionatedTemplates(accountBalance)
    : getTemplatesForAccount(accountBalance);

  async function addFromTemplate(template: GoalTemplate) {
    setAdding(template.id);
    try {
      const res = await fetch('/api/goals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: template.title,
          description: template.description,
          type: template.type,
          target: template.target,
          unit: template.unit,
          frequency: template.frequency,
          category: template.category,
          successCriteria: template.successCriteria,
          color: template.color,
          icon: template.icon,
          templateId: template.id,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? 'Failed to add goal');
      }
      setAdded((prev) => new Set(prev).add(template.title));
      toast.success(`Added: ${template.title}`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unexpected error');
    } finally {
      setAdding(null);
    }
  }

  if (templates.length === 0) {
    return null;
  }

  return (
    <GlassCard className={cn('p-5', className)}>
      <div className="mb-4 flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <div>
          <p className="text-sm font-semibold text-foreground">Small-account goal library</p>
          <p className="text-[11px] text-muted-foreground">
            Opinionated starters for ${accountBalance.toLocaleString()} accounts. One tap to
            activate.
          </p>
        </div>
      </div>
      <div className="space-y-2">
        {templates.map((template) => {
          const Icon = getGoalIcon(template.icon);
          const isAdded = added.has(template.title);
          return (
            <div
              key={template.id}
              className="flex items-start gap-3 rounded-lg border border-white/[0.05] bg-zinc-950/40 p-3"
            >
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: `${template.color}14`, color: template.color }}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-semibold text-foreground">{template.title}</p>
                  {template.opinionated ? (
                    <Badge variant="default" size="sm">
                      Core
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {template.description}
                </p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {template.suggestedDurationDays}-day focus · {template.successCriteria}
                </p>
              </div>
              <Button
                size="sm"
                variant={isAdded ? 'outline' : 'secondary'}
                disabled={adding === template.id || isAdded}
                onClick={() => addFromTemplate(template)}
                className="shrink-0"
              >
                {isAdded ? (
                  <Check className="h-3.5 w-3.5" />
                ) : adding === template.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                {isAdded ? 'Added' : 'Add'}
              </Button>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
}
