"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Plus, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { listTemplates } from "@/lib/playbook/templates";

interface SetupTemplatesProps {
  className?: string;
}

export function SetupTemplates({ className }: SetupTemplatesProps) {
  const router = useRouter();
  const templates = React.useMemo(() => listTemplates(), []);

  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Pre-built templates
          </h3>
          <p className="text-xs text-muted-foreground">
            Start from a proven structure, then tune it to your style.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <a href="/playbook/new">
            <Plus className="h-3.5 w-3.5" /> Blank setup
          </a>
        </Button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {templates.map((template) => (
          <Card
            key={template.id}
            variant="glass"
            className="flex h-full flex-col transition-transform duration-base hover:-translate-y-0.5"
          >
            <CardContent className="flex flex-1 flex-col p-4">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <Badge variant="glass" size="sm">
                    {template.category}
                  </Badge>
                  <h4 className="mt-1.5 text-sm font-semibold tracking-tight text-foreground">
                    {template.name}
                  </h4>
                </div>
                <BookOpen className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-xs text-muted-foreground">
                {template.description}
              </p>
              <div className="mt-3 flex items-center gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
                <span>{template.defaultRules.length} rules</span>
                <span aria-hidden>·</span>
                <span>{template.defaultChecklist.length} checks</span>
              </div>
              <div className="mt-auto flex items-center justify-end gap-2 pt-3">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    router.push(`/playbook/new?template=${template.id}`)
                  }
                >
                  <Sparkles className="h-3.5 w-3.5" /> Use template
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
