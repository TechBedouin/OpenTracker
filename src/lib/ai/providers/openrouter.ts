import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
  AIUsage,
} from "../provider";
import { parseSseStream, safeJsonParse } from "../provider";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const APP_NAME = "OpenTracker";

interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OpenAITool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

interface OpenRouterRequestBody {
  model: string;
  messages: OpenAIMessage[];
  temperature?: number;
  max_tokens?: number;
  stream: boolean;
  tools?: OpenAITool[];
}

interface OpenRouterResponse {
  model: string;
  choices: Array<{
    index: number;
    message: {
      role: "assistant";
      content: string | null;
      tool_calls?: Array<{
        id: string;
        type: "function";
        function: { name: string; arguments: string };
      }>;
    };
    finish_reason: string | null;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

interface OpenRouterStreamChunk {
  model: string;
  choices: Array<{
    index: number;
    delta: { role?: "assistant"; content?: string | null };
    finish_reason: string | null;
  }>;
}

function buildMessages(req: AICompletionRequest): OpenAIMessage[] {
  const out: OpenAIMessage[] = [];
  if (req.system) out.push({ role: "system", content: req.system });
  for (const m of req.messages) {
    if (m.role === "system") {
      out.push({ role: "system", content: m.content });
    } else {
      out.push({ role: m.role, content: m.content });
    }
  }
  return out;
}

function buildBody(req: AICompletionRequest, stream: boolean): OpenRouterRequestBody {
  const body: OpenRouterRequestBody = {
    model: env.AI_MODEL || "openai/gpt-4o",
    messages: buildMessages(req),
    stream,
  };
  if (typeof req.temperature === "number") body.temperature = req.temperature;
  if (typeof req.maxTokens === "number") body.max_tokens = req.maxTokens;
  if (req.tools && req.tools.length > 0) {
    body.tools = req.tools.map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
  }
  return body;
}

function parseUsage(usage: OpenRouterResponse["usage"]): AIUsage | undefined {
  if (!usage) return undefined;
  return {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
  };
}

async function callOpenRouter(
  req: AICompletionRequest,
  stream: boolean,
): Promise<Response> {
  const apiKey = env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY is not set");
  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "HTTP-Referer": env.NEXT_PUBLIC_APP_URL,
      "X-Title": APP_NAME,
    },
    body: JSON.stringify(buildBody(req, stream)),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenRouter API error ${response.status}: ${text}`);
  }
  return response;
}

export function openrouterProvider(): AIProvider {
  return {
    name: "openrouter",
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const res = await callOpenRouter({ ...req, stream: false }, false);
      const data = (await res.json()) as OpenRouterResponse;
      const choice = data.choices[0];
      return {
        content: choice?.message.content ?? "",
        toolCalls: choice?.message.tool_calls?.map((tc) => ({
          name: tc.function.name,
          arguments: safeJsonParse(tc.function.arguments) ?? {},
        })),
        usage: parseUsage(data.usage),
        model: data.model,
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const res = await callOpenRouter({ ...req, stream: true }, true);
      if (!res.body) return;
      for await (const payload of parseSseStream(res.body)) {
        const json = safeJsonParse(payload) as OpenRouterStreamChunk | null;
        if (!json) continue;
        const delta = json.choices[0]?.delta?.content;
        if (typeof delta === "string" && delta.length > 0) yield delta;
      }
    },
  };
}
