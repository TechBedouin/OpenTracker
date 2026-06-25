import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { aiStream, type AIMessage, type AIToolCall } from "@/lib/ai";
import { listMessages } from "@/lib/queries/coach";
import { buildCoachContext, type CoachContext } from "@/lib/coach/context-builder";
import { buildSystemPrompt } from "@/lib/coach/system-prompts";
import { COACH_TOOLS, executeCoachTool } from "@/lib/coach/tools";
import { sendMessageSchema, type Citation } from "@/lib/validators/coach";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: { id: string };
}

const MAX_HISTORY = 24;
const MAX_TOOL_ROUNDS = 3;
const MAX_RESPONSE_TOKENS = 1400;

export async function GET(_request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  try {
    const conversation = await prisma.conversation.findFirst({
      where: { id: params.id, userId: session.user.id },
      select: { id: true },
    });
    if (!conversation) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const messages = await listMessages(params.id);
    return NextResponse.json({ messages });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }
  const json = await request.json().catch(() => null);
  const parsed = sendMessageSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid message", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const conversation = await prisma.conversation.findFirst({
    where: { id: params.id, userId: session.user.id },
    select: { id: true, tone: true, mode: true, title: true },
  });
  if (!conversation) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const history = await listMessages(params.id);
  const recentHistory = history.slice(-MAX_HISTORY);

  const userMessage = await prisma.chatMessage.create({
    data: {
      conversationId: conversation.id,
      role: "USER",
      content: parsed.data.content,
      attachments: (parsed.data.attachments as unknown as object | undefined) ?? undefined,
    },
  });

  await prisma.conversation.update({
    where: { id: conversation.id },
    data: { updatedAt: new Date() },
  });

  const ctx = await buildCoachContext(session.user.id);
  const system = buildSystemPrompt(conversation.tone, contextFromCoach(ctx));

  const baseMessages: AIMessage[] = recentHistory
    .filter((m) => m.role === "USER" || m.role === "ASSISTANT")
    .map((m) => ({ role: m.role === "USER" ? "user" : "assistant", content: m.content }));
  baseMessages.push({ role: "user", content: parsed.data.content });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        send({ type: "user", userMessageId: userMessage.id });

        const messagesWithAttachments = maybeAttachImages(baseMessages, parsed.data.attachments);

        const toolResults: Array<{ name: string; result: unknown }> = [];
        const citations: Citation[] = [];
        let finalContent = "";

        const messagesForModel: AIMessage[] = [...messagesWithAttachments];
        let rounds = 0;
        let pendingToolCalls: AIToolCall[] = [];

        while (rounds < MAX_TOOL_ROUNDS) {
          rounds += 1;
          pendingToolCalls = [];
          let buffer = "";
          for await (const token of aiStream({
            system,
            messages: messagesForModel,
            tools: COACH_TOOLS,
            temperature: 0.6,
            maxTokens: MAX_RESPONSE_TOKENS,
          })) {
            buffer += token;
            if (token) {
              finalContent += token;
              send({ type: "token", content: token });
            }
          }

          const detected = extractToolCallsFromText(buffer);
          if (detected.length > 0) {
            pendingToolCalls = detected;
          }

          if (pendingToolCalls.length === 0) {
            break;
          }

          messagesForModel.push({ role: "assistant", content: buffer });
          for (const call of pendingToolCalls) {
            const toolResult = await executeCoachTool(
              { userId: session.user.id },
              call.name,
              call.arguments,
            );
            toolResults.push({ name: call.name, result: toolResult });
            extractCitationsFromToolResult(call.name, toolResult, citations);
            const toolMessage: AIMessage = {
              role: "user",
              content: `[Tool: ${call.name}] result: ${JSON.stringify(toolResult).slice(0, 1500)}`,
            };
            messagesForModel.push(toolMessage);
            send({
              type: "tool",
              name: call.name,
              citations: citations.slice(),
            });
          }
        }

        if (citations.length > 0) {
          send({ type: "citations", citations });
        }

        if (!finalContent.trim()) {
          finalContent = "I could not generate a response. Try rephrasing the question.";
          send({ type: "token", content: finalContent });
        }

        const saved = await prisma.chatMessage.create({
          data: {
            conversationId: conversation.id,
            role: "ASSISTANT",
            content: finalContent,
            citations: citations.length ? (citations as unknown as object) : undefined,
            toolCalls: toolResults.length
              ? (toolResults as unknown as object)
              : undefined,
          },
        });

        send({ type: "assistant", messageId: saved.id });
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Coach failed";
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "error", content: message })}\n\n`),
        );
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

function contextFromCoach(ctx: CoachContext) {
  return {
    winRate: ctx.winRate,
    avgR: ctx.avgR,
    streak: ctx.streak,
    goals: ctx.goals,
    rules: ctx.rules,
    recentTrades: ctx.recentTrades,
    todaysCheckIns: ctx.todaysCheckIns,
    drawdown: ctx.drawdown,
    sessionContext: ctx.sessionContext,
  };
}

function maybeAttachImages(
  messages: AIMessage[],
  attachments: { kind: string; url?: string; mimeType?: string }[] | undefined,
): AIMessage[] {
  if (!attachments || attachments.length === 0) return messages;
  const last = messages[messages.length - 1];
  if (!last) return messages;
  const note = attachments
    .map(
      (a) =>
        `[attached: ${a.kind}${a.mimeType ? ` (${a.mimeType})` : ""}] data-url: ${a.url?.slice(0, 30)}…`,
    )
    .join("\n");
  return [
    ...messages.slice(0, -1),
    { role: last.role, content: `${last.content}\n\n${note}` },
  ];
}

function extractToolCallsFromText(text: string): AIToolCall[] {
  const calls: AIToolCall[] = [];
  const regex = /```tool_call\s*([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = (match[1] ?? "").trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { name?: string; arguments?: Record<string, unknown> };
      if (parsed && typeof parsed.name === "string") {
        calls.push({
          name: parsed.name,
          arguments: parsed.arguments ?? {},
        });
      }
    } catch {
      // ignore malformed
    }
  }
  return calls;
}

function extractCitationsFromToolResult(
  toolName: string,
  result: unknown,
  citations: Citation[],
): void {
  if (!result) return;
  if (toolName === "queryTrades" && Array.isArray(result)) {
    for (const t of result) {
      if (t && typeof t === "object" && "id" in t) {
        const trade = t as {
          id: string;
          pair: string;
          direction: string;
          pnlR: number;
          entryTime: string;
        };
        const exists = citations.some((c) => c.id === trade.id);
        if (!exists) {
          citations.push({
            type: "trade",
            id: trade.id,
            label: `${trade.pair} ${trade.direction} ${
              trade.pnlR >= 0 ? "+" : ""
            }${trade.pnlR.toFixed(2)}R`,
            detail: new Date(trade.entryTime).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            }),
            href: `/trades/${trade.id}`,
          });
        }
      }
    }
  } else if (toolName === "getTradeContext" && result && typeof result === "object" && "id" in result) {
    const trade = result as {
      id: string;
      pair: string;
      direction: string;
      pnlR: number;
      entryTime: string;
    };
    citations.push({
      type: "trade",
      id: trade.id,
      label: `${trade.pair} ${trade.direction}`,
      detail: "Context",
      href: `/trades/${trade.id}`,
    });
  } else if (toolName === "getGoals" && Array.isArray(result)) {
    for (const g of result) {
      if (g && typeof g === "object" && "id" in g) {
        const goal = g as { id: string; title: string };
        citations.push({
          type: "goal",
          id: goal.id,
          label: goal.title,
          detail: "Active goal",
        });
      }
    }
  }
}
