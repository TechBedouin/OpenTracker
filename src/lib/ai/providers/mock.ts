import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
} from "../provider";

const PROVIDER_NAME = "mock" as const;

function pickLastUserMessage(req: AICompletionRequest): string {
  for (let i = req.messages.length - 1; i >= 0; i -= 1) {
    const message = req.messages[i];
    if (message && message.role === "user") return message.content;
  }
  return "(no user message)";
}

function buildEcho(req: AICompletionRequest): string {
  const user = pickLastUserMessage(req);
  const systemNote = req.system ? `\n[system noted: ${req.system.slice(0, 60)}...]` : "";
  return `[mock via ${env.AI_MODEL}] ${user}${systemNote}`;
}

export function mockProvider(): AIProvider {
  return {
    name: PROVIDER_NAME,
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const content = buildEcho(req);
      return {
        content,
        usage: {
          promptTokens: content.length,
          completionTokens: content.length,
          totalTokens: content.length * 2,
        },
        model: env.AI_MODEL || "mock-echo",
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const content = buildEcho(req);
      const tokens = content.split(/(\s+)/);
      for (const token of tokens) {
        if (token) yield token;
      }
    },
  };
}
