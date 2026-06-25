export * from "./provider";

import { getAIProvider } from "./provider";
import type {
  AICompletionRequest,
  AICompletionResponse,
} from "./provider";

export type {
  AIProviderName,
  AIMessage,
  AIMessageRole,
  AITool,
  AICompletionRequest,
  AICompletionResponse,
  AIToolCall,
  AIUsage,
  AIProvider,
} from "./provider";

export async function aiComplete(
  req: AICompletionRequest,
): Promise<AICompletionResponse> {
  return getAIProvider().complete(req);
}

export async function* aiStream(
  req: AICompletionRequest,
): AsyncIterable<string> {
  yield* getAIProvider().stream(req);
}
