"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { QuickPromptBar, type QuickPrompt } from "@/components/coach/quick-prompt-bar";

export function QuickPromptRedirectBar() {
  const router = useRouter();
  const handleSelect = React.useCallback(
    async (prompt: QuickPrompt) => {
      const res = await fetch("/api/coach/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: prompt.label,
          tone: "MENTOR",
          mode: prompt.mode ?? "CHAT",
          seedPrompt: prompt.prompt,
        }),
      });
      if (!res.ok) {
        return;
      }
      const data = (await res.json()) as { conversation: { id: string } };
      router.push(`/coach/${data.conversation.id}`);
    },
    [router],
  );

  return <QuickPromptBar onSelect={handleSelect} />;
}
