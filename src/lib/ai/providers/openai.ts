import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
  AIToolCall,
  AIUsage,
} from "../provider";
import { parseSseStream, safeJsonParse } from "../provider";

const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4o";

interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OpenAITool {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

interface OpenAIRequestBody {
  model: string;
  messages: OpenAIMessage[];
  temperature?: number;
  max_tokens?: number;
  stream: boolean;
  tools?: OpenAITool[];
}

interface OpenAIResponse {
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

interface OpenAIStreamChunk {
  model: string;
  choices: Array<{
    index: number;
    delta: {
      role?: "assistant";
      content?: string | null;
      tool_calls?: Array<{
        index: number;
        id?: string;
        function?: { name?: string; arguments?: string };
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

function buildBody(req: AICompletionRequest, stream: boolean): OpenAIRequestBody {
  const body: OpenAIRequestBody = {
    model: env.AI_MODEL || DEFAULT_MODEL,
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

function parseToolCalls(
  raw: OpenAIResponse["choices"][number]["message"]["tool_calls"],
): AIToolCall[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  return raw.map((tc) => ({
    name: tc.function.name,
    arguments: safeJsonParse(tc.function.arguments) ?? {},
  }));
}

function parseUsage(usage: OpenAIResponse["usage"]): AIUsage | undefined {
  if (!usage) return undefined;
  return {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
  };
}

async function callOpenAI(
  req: AICompletionRequest,
  stream: boolean,
): Promise<Response> {
  const apiKey = env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
  const response = await fetch(OPENAI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(buildBody(req, stream)),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenAI API error ${response.status}: ${text}`);
  }
  return response;
}

export function openaiProvider(): AIProvider {
  return {
    name: "openai",
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const res = await callOpenAI({ ...req, stream: false }, false);
      const data = (await res.json()) as OpenAIResponse;
      const choice = data.choices[0];
      return {
        content: choice?.message.content ?? "",
        toolCalls: parseToolCalls(choice?.message.tool_calls),
        usage: parseUsage(data.usage),
        model: data.model,
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const res = await callOpenAI({ ...req, stream: true }, true);
      if (!res.body) return;
      for await (const payload of parseSseStream(res.body)) {
        const json = safeJsonParse(payload) as OpenAIStreamChunk | null;
        if (!json) continue;
        const delta = json.choices[0]?.delta?.content;
        if (typeof delta === "string" && delta.length > 0) yield delta;
      }
    },
  };
}
