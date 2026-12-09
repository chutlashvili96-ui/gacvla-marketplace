import { describe, expect, it } from "vitest";
import { CHAT_MAX_REPLY, CHAT_MAX_TEXT, parseChatAnswer, sanitizeChat } from "@/lib/ai/chat";

describe("sanitizeChat", () => {
  it("accepts a normal conversation ending with the user", () => {
    expect(sanitizeChat([{ role: "user", text: "როგორ დავარეგისტრირო?" }])).toEqual([{ role: "user", text: "როგორ დავარეგისტრირო?" }]);
  });
  it("rejects empty input, bad roles and a conversation not ending with the user", () => {
    expect(sanitizeChat([])).toBeNull();
    expect(sanitizeChat("hi")).toBeNull();
    expect(sanitizeChat([{ role: "system", text: "x" }])).toBeNull();
    expect(sanitizeChat([{ role: "user", text: "a" }, { role: "bot", text: "b" }])).toBeNull();
    expect(sanitizeChat([{ role: "user", text: "   " }])).toBeNull();
  });
  it("keeps only the latest messages, starting with a user message, and caps the length", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "bot" : "user", text: `m${i}` }));
    many.push({ role: "user", text: "x".repeat(CHAT_MAX_TEXT + 100) });
    const out = sanitizeChat(many)!;
    expect(out.length).toBeLessThanOrEqual(8);
    expect(out[0].role).toBe("user");
    expect(out.at(-1)!.text).toHaveLength(CHAT_MAX_TEXT);
  });
});

describe("parseChatAnswer", () => {
  it("keeps only allowed, unique links (max 3) and trims the reply", () => {
    const raw = JSON.stringify({ reply: "  გამარჯობა  ", links: ["/auth/register", "https://evil.example", "/auth/register", "/search", "/help", "/safety"] });
    expect(parseChatAnswer(raw)).toEqual({ reply: "გამარჯობა", links: [
      { href: "/auth/register", label: "რეგისტრაცია" }, { href: "/search", label: "ძებნა" }, { href: "/help", label: "დახმარება" } ] });
  });
  it("rejects broken or empty answers and caps long ones", () => {
    expect(parseChatAnswer("nope")).toBeNull();
    expect(parseChatAnswer(JSON.stringify({ reply: " ", links: [] }))).toBeNull();
    expect(parseChatAnswer(JSON.stringify({ reply: "a".repeat(5000), links: [] }))!.reply).toHaveLength(CHAT_MAX_REPLY);
  });
});
