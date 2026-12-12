import { describe, expect, it } from "vitest";
import { CHAT_MAX_MESSAGES, CHAT_MAX_REPLY, CHAT_MAX_TEXT, chatSearchHref, chatSystemInstruction, parseChatAnswer, parseChatSearch, sanitizeChat } from "@/lib/ai/chat";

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
    const many = Array.from({ length: CHAT_MAX_MESSAGES + 12 }, (_, i) => ({ role: i % 2 ? "bot" : "user", text: `m${i}` }));
    many.push({ role: "user", text: "x".repeat(CHAT_MAX_TEXT + 100) });
    const out = sanitizeChat(many)!;
    expect(out.length).toBeLessThanOrEqual(CHAT_MAX_MESSAGES);
    expect(out[0].role).toBe("user");
    expect(out.at(-1)!.text).toHaveLength(CHAT_MAX_TEXT);
  });
});

describe("parseChatAnswer", () => {
  it("keeps only allowed, unique links (max 3) and trims the reply", () => {
    const raw = JSON.stringify({ reply: "  გამარჯობა  ", links: ["/auth/register", "https://evil.example", "/auth/register", "/search", "/help", "/safety"] });
    expect(parseChatAnswer(raw)).toEqual({ reply: "გამარჯობა", links: [
      { href: "/auth/register", label: "რეგისტრაცია" }, { href: "/search", label: "ძებნა" }, { href: "/help", label: "დახმარება" } ], search: null });
  });
  it("rejects broken or empty answers and caps long ones", () => {
    expect(parseChatAnswer("nope")).toBeNull();
    expect(parseChatAnswer(JSON.stringify({ reply: " ", links: [] }))).toBeNull();
    expect(parseChatAnswer(JSON.stringify({ reply: "a".repeat(5000), links: [] }))!.reply).toHaveLength(CHAT_MAX_REPLY);
  });
});

describe("parseChatSearch", () => {
  it("keeps known values and drops unknown ones", () => {
    expect(parseChatSearch({ q: "  ველოსიპედი  ", type: "free", category: "sports", city: "tbilisi" }))
      .toEqual({ q: "ველოსიპედი", type: "free", category: "sports", city: "tbilisi", district: null });
    expect(parseChatSearch({ q: "სკამი", type: "gift", category: "cars", city: "paris" }))
      .toEqual({ q: "სკამი", type: null, category: null, city: null, district: null });
  });
  it("needs a search word or a category, and cleans the word", () => {
    expect(parseChatSearch(null)).toBeNull();
    expect(parseChatSearch({ q: "", type: "gift", city: "paris" })).toBeNull();
    expect(parseChatSearch({ q: "", category: "books" })).toEqual({ q: "", type: null, category: "books", city: null, district: null });
    // a place alone is a search too
    expect(parseChatSearch({ q: "", city: "tbilisi", district: "saburtalo" })).toEqual({ q: "", type: null, category: null, city: "tbilisi", district: "saburtalo" });
    expect(parseChatSearch({ q: "a\nb".repeat(40) })!.q.length).toBeLessThanOrEqual(60);
  });
  it("is read from the model's answer", () => {
    const raw = JSON.stringify({ reply: "ვეძებ.", links: [], search: { q: "ტელევიზორი", type: null, category: "electronics", city: "batumi" } });
    expect(parseChatAnswer(raw)!.search).toEqual({ q: "ტელევიზორი", type: null, category: "electronics", city: "batumi", district: null });
  });
});

describe("chatSearchHref", () => {
  it("builds the site's own search link", () => {
    expect(chatSearchHref({ q: "ველოსიპედი", type: "free", category: null, city: "tbilisi", district: null })).toBe("/search?q=%E1%83%95%E1%83%94%E1%83%9A%E1%83%9D%E1%83%A1%E1%83%98%E1%83%9E%E1%83%94%E1%83%93%E1%83%98&type=free&city=tbilisi");
    expect(chatSearchHref({ q: "", type: null, category: null, city: null, district: null })).toBe("/search");
  });
  it("leaves the guessed category out when there is a keyword, and keeps the district", () => {
    expect(chatSearchHref({ q: "ყავა", type: null, category: "home-garden", city: "tbilisi", district: "saburtalo" })).not.toContain("category");
    expect(chatSearchHref({ q: "", type: null, category: "books", city: "tbilisi", district: "saburtalo" })).toBe("/search?category=books&city=tbilisi&district=saburtalo");
  });
});

describe("chatSystemInstruction", () => {
  it("tells the bot whether the person is signed in, and nothing else about them", () => {
    expect(chatSystemInstruction(false, true)).toContain("უკვე შესულია");
    expect(chatSystemInstruction(false, false)).toContain("სტუმარია");
  });
  it("lists the categories and cities the search may use", () => {
    const text = chatSystemInstruction(true, false);
    expect(text).toContain("home-garden");
    expect(text).toContain("tbilisi");
  });
});
