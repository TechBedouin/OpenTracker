import Link from 'next/link';
import { Target } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';

interface GoalsEmptyProps {
  accountBalance?: number;
  className?: string;
}

export function GoalsEmpty({ accountBalance = 0, className }: GoalsEmptyProps) {
  return (
    <EmptyState
      variant="bordered"
      size="lg"
      className={cn(className)}
      icon={<Target className="h-7 w-7" />}
      title="No process goals yet"
      description="You are not here to make money today. You are here to repeat a process that makes money over a career. Start with the small-account library — it's opinionated on purpose."
      action={
        <div className="flex flex-col items-center gap-2 sm:flex-row">
          <Button asChild>
            <Link href="/goals/milestones">See the milestone path</Link>
          </Button>
          {accountBalance > 0 ? (
            <span className="text-xs text-muted-foreground">
              Library filters to your ${accountBalance.toLocaleString()} account
            </span>
          ) : null}
        </div>
      }
    />
  );
}
