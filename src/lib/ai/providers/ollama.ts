import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
  AIUsage,
} from "../provider";
import { parseSseStream, safeJsonParse } from "../provider";

interface OllamaMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OllamaToolFunction {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
}

interface OllamaRequestBody {
  model: string;
  messages: OllamaMessage[];
  stream: boolean;
  options?: { temperature?: number; num_predict?: number };
  tools?: OllamaToolFunction[];
}

interface OllamaResponse {
  model: string;
  message: {
    role: "assistant";
    content: string;
    tool_calls?: Array<{ function: { name: string; arguments: Record<string, unknown> } }>;
  };
  prompt_eval_count?: number;
  eval_count?: number;
}

interface OllamaStreamChunk {
  model: string;
  message: { role: "assistant"; content: string };
  done: boolean;
  prompt_eval_count?: number;
  eval_count?: number;
}

function getBaseUrl(): string {
  return (env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/$/, "");
}

function buildMessages(req: AICompletionRequest): OllamaMessage[] {
  const out: OllamaMessage[] = [];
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

function buildBody(req: AICompletionRequest, stream: boolean): OllamaRequestBody {
  const body: OllamaRequestBody = {
    model: env.OLLAMA_MODEL || env.AI_MODEL || "llama3.1",
    messages: buildMessages(req),
    stream,
  };
  const options: NonNullable<OllamaRequestBody["options"]> = {};
  if (typeof req.temperature === "number") options.temperature = req.temperature;
  if (typeof req.maxTokens === "number") options.num_predict = req.maxTokens;
  if (Object.keys(options).length > 0) body.options = options;
  if (req.tools && req.tools.length > 0) {
    body.tools = req.tools.map((t) => ({
      type: "function",
      function: { name: t.name, description: t.description, parameters: t.parameters },
    }));
  }
  return body;
}

async function callOllama(
  req: AICompletionRequest,
  stream: boolean,
): Promise<Response> {
  const url = `${getBaseUrl()}/v1/chat/completions`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildBody(req, stream)),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Ollama API error ${response.status}: ${text}`);
  }
  return response;
}

function parseUsage(prompt: number | undefined, completion: number | undefined): AIUsage | undefined {
  if (typeof prompt !== "number" || typeof completion !== "number") return undefined;
  return { promptTokens: prompt, completionTokens: completion, totalTokens: prompt + completion };
}

export function ollamaProvider(): AIProvider {
  return {
    name: "ollama",
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const res = await callOllama({ ...req, stream: false }, false);
      const data = (await res.json()) as OllamaResponse;
      return {
        content: data.message?.content ?? "",
        toolCalls: data.message?.tool_calls?.map((tc) => ({
          name: tc.function.name,
          arguments: tc.function.arguments,
        })),
        usage: parseUsage(data.prompt_eval_count, data.eval_count),
        model: data.model,
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const res = await callOllama({ ...req, stream: true }, true);
      if (!res.body) return;
      for await (const payload of parseSseStream(res.body)) {
        const json = safeJsonParse(payload) as OllamaStreamChunk | null;
        if (!json) continue;
        const chunk = json.message?.content;
        if (typeof chunk === "string" && chunk.length > 0) yield chunk;
      }
    },
  };
}
