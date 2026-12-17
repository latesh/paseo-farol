import { describe, expect, it } from "vitest";
import { encodeChatCursor, formatChat, parseChatCursor } from "../server/chat";

describe("chat history pages", () => {
  it("formats user and assistant messages with role headings", () => {
    const out = formatChat(
      [
        { type: "user_message", text: "What is the **price**?" },
        { type: "tool_call", text: "ignored" },
        { type: "assistant_message", text: "About **76k**.\n\n- one\n- two" },
        { type: "assistant_message", text: "[System Error] boom" },
      ],
      "en",
    );
    expect(out).toContain("# You\n\nWhat is the **price**?");
    expect(out).toContain("# Paseo\n\nAbout **76k**.\n\n- one\n- two");
    expect(out).not.toContain("boom");
  });

  it("keeps a long assistant response whole", () => {
    const long = Array.from({ length: 900 }, (_, i) => `- item ${i}: some text about the topic`).join("\n");
    const out = formatChat([{ type: "assistant_message", text: long }], "en");
    expect(out).toContain("- item 899: some text about the topic");
    expect(out.endsWith("…")).toBe(false);
  });

  it("uses Chinese speaker labels", () => {
    const out = formatChat([{ type: "user_message", text: "你好" }], "zh");
    expect(out).toBe("# 你\n\n你好");
  });

  it("round-trips the older-page cursor", () => {
    const cursor = { epoch: "epoch-1", seq: 42 };
    expect(parseChatCursor(encodeChatCursor(cursor))).toEqual(cursor);
    expect(parseChatCursor("bad")).toBeUndefined();
  });
});
