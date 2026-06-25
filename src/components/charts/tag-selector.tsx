"use client";

import * as React from "react";
import { Check, Plus, Tag as TagIcon } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  TAG_CATEGORY_LABELS,
} from "@/lib/validators/chart";

export interface TagOption {
  id: string;
  name: string;
  slug: string;
  color: string | null;
  category: string;
}

interface TagSelectorProps {
  available: TagOption[];
  selected: string[];
  onChange: (selectedIds: string[]) => void;
  onCreate?: (name: string, category: string) => Promise<TagOption | null>;
  category?: string;
  placeholder?: string;
  max?: number;
  className?: string;
  disabled?: boolean;
}

export function TagSelector({
  available,
  selected,
  onChange,
  onCreate,
  category,
  placeholder = "Search tags…",
  max = 20,
  className,
  disabled,
}: TagSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [creating, setCreating] = React.useState<string | null>(null);

  const filtered = React.useMemo(() => {
    const lower = query.toLowerCase().trim();
    return available
      .filter((t) =>
        category ? t.category === category : true
      )
      .filter((t) =>
        lower ? t.name.toLowerCase().includes(lower) : true
      )
      .slice(0, max);
  }, [available, query, category, max]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, TagOption[]>();
    for (const t of filtered) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  function toggle(id: string) {
    if (selected.includes(id)) {
      onChange(selected.filter((s) => s !== id));
    } else {
      onChange([...selected, id]);
    }
  }

  async function handleCreate(name: string) {
    if (!onCreate) return;
    setCreating(name);
    try {
      const cat = category ?? "CUSTOM";
      const result = await onCreate(name, cat);
      if (result) {
        onChange([...selected, result.id]);
      }
    } finally {
      setCreating(null);
    }
  }

  const selectedTags = selected
    .map((id) => available.find((t) => t.id === id))
    .filter((t): t is TagOption => Boolean(t));

  const hasExactMatch = filtered.some(
    (t) => t.name.toLowerCase() === query.toLowerCase().trim()
  );
  const trimmed = query.trim();
  const canCreate = Boolean(onCreate) && trimmed.length > 0 && !hasExactMatch;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {selectedTags.map((tag) => (
        <Badge
          key={tag.id}
          variant="outline"
          size="sm"
          className="cursor-pointer border-dashed"
          style={
            tag.color
              ? { borderColor: `${tag.color}66`, color: tag.color, background: `${tag.color}15` }
              : undefined
          }
          onClick={() => toggle(tag.id)}
        >
          <TagIcon className="h-3 w-3" aria-hidden />
          {tag.name}
        </Badge>
      ))}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled}
            className="h-7"
          >
            <Plus className="h-3 w-3" aria-hidden />
            {selected.length === 0 ? "Add tag" : "Edit"}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-72 p-0">
          <div className="border-b border-white/[0.06] p-2">
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              className="h-8"
            />
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            {grouped.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No tags match.
              </p>
            ) : (
              grouped.map(([cat, tags]) => (
                <div key={cat} className="mb-2 last:mb-0">
                  <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {TAG_CATEGORY_LABELS[cat as keyof typeof TAG_CATEGORY_LABELS] ?? cat}
                  </p>
                  {tags.map((tag) => {
                    const isSelected = selected.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => toggle(tag.id)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                          isSelected
                            ? "bg-primary/10 text-primary"
                            : "hover:bg-white/[0.04]"
                        )}
                      >
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ background: tag.color ?? "#94a3b8" }}
                            aria-hidden
                          />
                          {tag.name}
                        </span>
                        {isSelected ? (
                          <Check className="h-3.5 w-3.5" aria-hidden />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
            {canCreate ? (
              <button
                type="button"
                disabled={creating === trimmed}
                onClick={() => handleCreate(trimmed)}
                className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-white/10 px-2 py-1.5 text-left text-sm transition-colors hover:border-primary/40 hover:bg-primary/5"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden />
                {creating === trimmed ? "Creating…" : `Create "${trimmed}"`}
              </button>
            ) : null}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
