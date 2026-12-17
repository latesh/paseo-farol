// Paged chat transcript for a board's open card. One page is a range of
// Paseo timeline items, folded to speaker-tagged Farol markdown.
import type { PaseoApi } from "./paseo-types";
import type { ChatInput, ChatResult } from "../shared/protocol";
import { farolMarkdown } from "./markdown";

/** Chat messages are never clipped: the board paginates them itself. */
const CHAT_MESSAGE_MAX = Number.MAX_SAFE_INTEGER;

/** The timeline message shapes the chat reader shows. */
export interface ChatItem {
  type: string;
  text?: string;
}

/** The cursor is Paseo's timeline startCursor, encoded as `epoch:seq`. */
export function encodeChatCursor(cursor: { epoch: string; seq: number }): string {
  return `${cursor.epoch}:${cursor.seq}`;
}

export function parseChatCursor(text: string | undefined): { epoch: string; seq: number } | undefined {
  if (!text) return undefined;
  const at = text.lastIndexOf(":");
  if (at <= 0) return undefined;
  const seq = Number(text.slice(at + 1));
  if (!Number.isInteger(seq) || seq < 0) return undefined;
  return { epoch: text.slice(0, at), seq };
}

/** Formats user and assistant messages as Farol markdown with role headings. */
export function formatChat(items: readonly ChatItem[], lang: "zh" | "en"): string {
  const you = lang === "zh" ? "你" : "You";
  const parts: string[] = [];
  for (const item of items) {
    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (!text) continue;
    if (item.type === "user_message") {
      const body = farolMarkdown(text, CHAT_MESSAGE_MAX);
      if (body) parts.push(`# ${you}\n\n${body}`);
    } else if (item.type === "assistant_message") {
      if (text.startsWith("[System Error]")) continue;
      const body = farolMarkdown(text, CHAT_MESSAGE_MAX);
      if (body) parts.push(`# Paseo\n\n${body}`);
    }
  }
  return parts.join("\n\n");
}

/** Fetches one page of chat, newest first when no cursor is given. */
export async function fetchChatPage(
  paseo: PaseoApi,
  input: ChatInput,
  lang: "zh" | "en",
): Promise<ChatResult> {
  const ref = paseo.agents.ref(input.agent);
  const limit = Math.max(1, Math.min(input.limit ?? 40, 100));
  const cursor = parseChatCursor(input.cursor);
  const page = await ref.timeline.refetch(
    cursor
      ? { direction: "before", cursor, limit, projection: "projected" }
      : { direction: "tail", limit, projection: "projected" },
  );
  const items = page.entries.map((entry) => entry.item as unknown as ChatItem);
  return {
    ok: true,
    text: formatChat(items, lang),
    cursor: page.hasOlder && page.startCursor ? encodeChatCursor(page.startCursor) : undefined,
    hasMore: page.hasOlder,
  };
}
