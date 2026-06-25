import { env } from "@/lib/env";
import type {
  AIProvider,
  AICompletionRequest,
  AICompletionResponse,
  AIUsage,
} from "../provider";
import { parseLineDelimitedJson, safeJsonParse } from "../provider";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const DEFAULT_MODEL = "gemini-1.5-pro";

interface GeminiPart {
  text?: string;
}

interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

interface GeminiRequestBody {
  contents: GeminiContent[];
  systemInstruction?: { parts: GeminiPart[] };
  generationConfig?: {
    temperature?: number;
    maxOutputTokens?: number;
  };
  tools?: Array<{
    functionDeclarations: Array<{
      name: string;
      description: string;
      parameters: Record<string, unknown>;
    }>;
  }>;
}

interface GeminiResponse {
  modelVersion?: string;
  candidates: Array<{
    content: {
      role: "model";
      parts: Array<
        | { text: string }
        | { functionCall: { name: string; args: Record<string, unknown> } }
      >;
    };
    finishReason: string;
    index: number;
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

interface GeminiStreamChunk {
  modelVersion?: string;
  candidates: Array<{
    content: {
      role: "model";
      parts: Array<
        | { text: string }
        | { functionCall: { name: string; args: Record<string, unknown> } }
      >;
    };
  }>;
  usageMetadata?: {
    promptTokenCount: number;
    candidatesTokenCount: number;
    totalTokenCount: number;
  };
}

function buildContents(req: AICompletionRequest): GeminiContent[] {
  return req.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
}

function buildBody(req: AICompletionRequest): GeminiRequestBody {
  const body: GeminiRequestBody = {
    contents: buildContents(req),
  };
  if (req.system) {
    body.systemInstruction = { parts: [{ text: req.system }] };
  }
  const generationConfig: NonNullable<GeminiRequestBody["generationConfig"]> = {};
  if (typeof req.temperature === "number") generationConfig.temperature = req.temperature;
  if (typeof req.maxTokens === "number") generationConfig.maxOutputTokens = req.maxTokens;
  if (Object.keys(generationConfig).length > 0) body.generationConfig = generationConfig;
  if (req.tools && req.tools.length > 0) {
    body.tools = [
      {
        functionDeclarations: req.tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: t.parameters,
        })),
      },
    ];
  }
  return body;
}

function parseUsage(meta: GeminiResponse["usageMetadata"]): AIUsage | undefined {
  if (!meta) return undefined;
  return {
    promptTokens: meta.promptTokenCount,
    completionTokens: meta.candidatesTokenCount,
    totalTokens: meta.totalTokenCount,
  };
}

function requireApiKey(): string {
  const key = env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  return key;
}

async function callGemini(
  req: AICompletionRequest,
  stream: boolean,
): Promise<Response> {
  const model = encodeURIComponent(env.AI_MODEL || DEFAULT_MODEL);
  const action = stream ? "streamGenerateContent" : "generateContent";
  const url = `${GEMINI_BASE}/${model}:${action}?key=${requireApiKey()}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(buildBody(req)),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Gemini API error ${response.status}: ${text}`);
  }
  return response;
}

function extractText(parts: GeminiResponse["candidates"][number]["content"]["parts"]): string {
  let text = "";
  for (const part of parts) {
    if ("text" in part && typeof part.text === "string") {
      text += part.text;
    }
  }
  return text;
}

function extractFunctionCalls(
  parts: GeminiResponse["candidates"][number]["content"]["parts"],
): Array<{ name: string; arguments: Record<string, unknown> }> | undefined {
  const calls: Array<{ name: string; arguments: Record<string, unknown> }> = [];
  for (const part of parts) {
    if ("functionCall" in part) {
      calls.push({ name: part.functionCall.name, arguments: part.functionCall.args ?? {} });
    }
  }
  return calls.length > 0 ? calls : undefined;
}

export function geminiProvider(): AIProvider {
  return {
    name: "gemini",
    async complete(req: AICompletionRequest): Promise<AICompletionResponse> {
      const res = await callGemini({ ...req, stream: false }, false);
      const data = (await res.json()) as GeminiResponse;
      const candidate = data.candidates[0];
      const parts = candidate?.content.parts ?? [];
      return {
        content: extractText(parts),
        toolCalls: extractFunctionCalls(parts),
        usage: parseUsage(data.usageMetadata),
        model: data.modelVersion ?? (env.AI_MODEL || DEFAULT_MODEL),
      };
    },
    async *stream(req: AICompletionRequest): AsyncIterable<string> {
      const res = await callGemini({ ...req, stream: true }, true);
      if (!res.body) return;
      for await (const raw of parseLineDelimitedJson(res.body)) {
        const obj = safeJsonParse(JSON.stringify(raw)) as GeminiStreamChunk | null;
        if (!obj) continue;
        const parts = obj.candidates?.[0]?.content.parts ?? [];
        for (const part of parts) {
          if ("text" in part && typeof part.text === "string" && part.text.length > 0) {
            yield part.text;
          }
        }
      }
    },
  };
}
