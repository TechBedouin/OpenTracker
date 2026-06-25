export type AIProviderName =
  | "openai"
  | "anthropic"
  | "openrouter"
  | "gemini"
  | "ollama"
  | "mock";

export type AIMessageRole = "user" | "assistant" | "system";

export interface AIMessage {
  role: AIMessageRole;
  content: string;
}

export interface AITool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface AICompletionRequest {
  system?: string;
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  stream?: boolean;
  tools?: AITool[];
}

export interface AIToolCall {
  name: string;
  arguments: Record<string, unknown>;
}

export interface AIUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface AICompletionResponse {
  content: string;
  toolCalls?: AIToolCall[];
  usage?: AIUsage;
  model: string;
}

export interface AIProvider {
  name: AIProviderName;
  complete(req: AICompletionRequest): Promise<AICompletionResponse>;
  stream(req: AICompletionRequest): AsyncIterable<string>;
}

export async function* parseSseStream(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.replace(/\r$/, "");
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (payload && payload !== "[DONE]") yield payload;
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function* parseLineDelimitedJson(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<unknown> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const rawLine of lines) {
        const line = rawLine.replace(/\r$/, "").trim();
        if (!line) continue;
        const prefix = line.startsWith("data:") ? line.slice(5).trim() : line;
        if (!prefix || prefix === "[DONE]") continue;
        try {
          yield JSON.parse(prefix);
        } catch {
          continue;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export function safeJsonParse(input: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(input);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

import { openaiProvider } from "./providers/openai";
import { anthropicProvider } from "./providers/anthropic";
import { openrouterProvider } from "./providers/openrouter";
import { geminiProvider } from "./providers/gemini";
import { ollamaProvider } from "./providers/ollama";
import { mockProvider } from "./providers/mock";
import { env } from "@/lib/env";

const factories: Record<AIProviderName, () => AIProvider> = {
  openai: () => openaiProvider(),
  anthropic: () => anthropicProvider(),
  openrouter: () => openrouterProvider(),
  gemini: () => geminiProvider(),
  ollama: () => ollamaProvider(),
  mock: () => mockProvider(),
};

let cachedProvider: AIProvider | null = null;
let cachedName: AIProviderName | null = null;

export function getAIProvider(): AIProvider {
  const name = env.AI_PROVIDER as AIProviderName;
  if (cachedProvider && cachedName === name) return cachedProvider;
  const factory = factories[name] ?? factories.mock;
  cachedProvider = factory();
  cachedName = name;
  return cachedProvider;
}

export function resetAIProvider(): void {
  cachedProvider = null;
  cachedName = null;
}
