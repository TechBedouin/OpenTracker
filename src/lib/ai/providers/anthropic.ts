import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
  AIUsage,
} from "../provider";
import { safeJsonParse } from "../provider";

const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION = "2023-06-01";
const DEFAULT_MODEL = "claude-3-5-sonnet-latest";
const DEFAULT_MAX_TOKENS = 1024;

interface AnthropicMessage {
  role: "user" | "assistant";
  content: string;
}

interface AnthropicTool {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
}

interface AnthropicRequestBody {
  model: string;
  system?: string;
  messages: AnthropicMessage[];
  max_tokens: number;
  temperature?: number;
  stream: boolean;
  tools?: AnthropicTool[];
}

interface AnthropicResponse {
  id: string;
  model: string;
  content: Array<
    | { type: "text"; text: string }
    | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> }
  >;
  stop_reason: string | null;
  usage: { input_tokens: number; output_tokens: number };
}

interface AnthropicStreamEvent {
  type: string;
  index?: number;
  delta?: { type: string; text?: string };
  message?: AnthropicResponse;
}

function buildMessages(req: AICompletionRequest): AnthropicMessage[] {
  return req.messages
    .filter((m): m is { role: "user" | "assistant"; content: string } =>
      m.role === "user" || m.role === "assistant",
    )
    .map((m) => ({ role: m.role, content: m.content }));
}

function buildBody(req: AICompletionRequest, stream: boolean): AnthropicRequestBody {
  const body: AnthropicRequestBody = {
    model: env.AI_MODEL || DEFAULT_MODEL,
    messages: buildMessages(req),
    max_tokens: req.maxTokens ?? DEFAULT_MAX_TOKENS,
    stream,
  };
  if (req.system) body.system = req.system;
  if (typeof req.temperature === "number") body.temperature = req.temperature;
  if (req.tools && req.tools.length > 0) {
    body.tools = req.tools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.parameters,
    }));
  }
  return body;
}

function parseUsage(usage: AnthropicResponse["usage"]): AIUsage {
  return {
    promptTokens: usage.input_tokens,
    completionTokens: usage.output_tokens,
    totalTokens: usage.input_tokens + usage.output_tokens,
  };
}

async function callAnthropic(
  req: AICompletionRequest,
  stream: boolean,
): Promise<Response> {
  const apiKey = env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  const response = await fetch(ANTHROPIC_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": ANTHROPIC_VERSION,
    },
    body: JSON.stringify(buildBody(req, stream)),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${text}`);
  }
  return response;
}

function parseAnthropicSseBlock(block: string): AnthropicStreamEvent | null {
  const lines = block.split("\n");
  let data = "";
  for (const line of lines) {
    if (line.startsWith("data:")) {
      data += line.slice(5).trim();
    }
  }
  if (!data) return null;
  return safeJsonParse(data) as AnthropicStreamEvent | null;
}

export function anthropicProvider(): AIProvider {
  return {
    name: "anthropic",
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const res = await callAnthropic({ ...req, stream: false }, false);
      const data = (await res.json()) as AnthropicResponse;
      const textBlock = data.content.find(
        (c): c is { type: "text"; text: string } => c.type === "text",
      );
      const toolBlock = data.content.find(
        (c): c is { type: "tool_use"; id: string; name: string; input: Record<string, unknown> } =>
          c.type === "tool_use",
      );
      return {
        content: textBlock?.text ?? "",
        toolCalls: toolBlock
          ? [{ name: toolBlock.name, arguments: toolBlock.input }]
          : undefined,
        usage: parseUsage(data.usage),
        model: data.model,
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const res = await callAnthropic({ ...req, stream: true }, true);
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";
          for (const block of blocks) {
            const event = parseAnthropicSseBlock(block);
            if (!event) continue;
            if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
              if (event.delta.text) yield event.delta.text;
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    },
  };
}
