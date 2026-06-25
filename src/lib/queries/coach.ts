import { prisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import type { Tone, Mode } from "@/lib/validators/coach";

export interface ConversationListItem {
  id: string;
  title: string;
  tone: Tone;
  mode: Mode;
  pinned: boolean;
  lastMessageAt: Date | null;
  lastMessagePreview: string | null;
  messageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

function ensureUserId(userId: string | undefined): string {
  if (!userId) throw new Error("Unauthorized");
  return userId;
}

export async function listConversations(): Promise<ConversationListItem[]> {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const conversations = await prisma.conversation.findMany({
    where: { userId },
    orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
    take: 100,
    include: {
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { content: true, createdAt: true },
      },
      _count: { select: { messages: true } },
    },
  });
  return conversations.map((c) => ({
    id: c.id,
    title: c.title,
    tone: c.tone as Tone,
    mode: c.mode as Mode,
    pinned: c.pinned,
    lastMessageAt: c.messages[0]?.createdAt ?? null,
    lastMessagePreview: c.messages[0]?.content.slice(0, 80) ?? null,
    messageCount: c._count.messages,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  }));
}

export async function getConversation(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.conversation.findFirst({
    where: { id, userId },
    include: {
      _count: { select: { messages: true } },
    },
  });
}

export async function listMessages(conversationId: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true },
  });
  if (!conversation) throw new Error("Conversation not found");
  return prisma.chatMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: "asc" },
    take: 200,
  });
}

export async function saveMessage(
  conversationId: string,
  data: {
    role: "USER" | "ASSISTANT" | "SYSTEM" | "TOOL";
    content: string;
    attachments?: unknown;
    citations?: unknown;
    toolCalls?: unknown;
    tokensUsed?: number;
    latencyMs?: number;
  },
) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, userId },
    select: { id: true },
  });
  if (!conversation) throw new Error("Conversation not found");
  return prisma.chatMessage.create({
    data: {
      conversationId: conversation.id,
      role: data.role,
      content: data.content,
      attachments: (data.attachments as object | undefined) ?? undefined,
      citations: (data.citations as object | undefined) ?? undefined,
      toolCalls: (data.toolCalls as object | undefined) ?? undefined,
      tokensUsed: data.tokensUsed ?? null,
      latencyMs: data.latencyMs ?? null,
    },
  });
}

export async function createConversation(input: {
  title?: string;
  tone?: Tone;
  mode?: Mode;
  pinned?: boolean;
}) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const title = input.title?.trim() || "New conversation";
  return prisma.conversation.create({
    data: {
      userId,
      title,
      tone: input.tone ?? "MENTOR",
      mode: input.mode ?? "CHAT",
      pinned: input.pinned ?? false,
    },
  });
}

export async function updateConversation(
  id: string,
  patch: { title?: string; tone?: Tone; pinned?: boolean },
) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.conversation.update({
    where: { id, userId },
    data: patch,
  });
}

export async function deleteConversation(id: string) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  const conversation = await prisma.conversation.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!conversation) throw new Error("Conversation not found");
  await prisma.conversation.delete({ where: { id: conversation.id } });
  return { id: conversation.id };
}

export async function listTradeGrades(limit = 20) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.tradeGrade.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function listReviews(limit = 12) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.aIReview.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}

export async function listAIPatterns(limit = 12) {
  const session = await auth();
  const userId = ensureUserId(session?.user?.id);
  return prisma.aIPattern.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
}
