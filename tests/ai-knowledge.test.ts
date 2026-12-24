import { describe, expect, it } from "vitest";
import { anonymizeQuestion, knowledgePrompt, questionKey } from "@/lib/ai/knowledge";

describe("anonymizeQuestion", () => {
  it("removes e-mails, phones, links and long numbers", () => {
    const out = anonymizeQuestion("მიპასუხე ელფოსტაზე giorgi@example.com ან ზარი +995 555 12 34 56, ნახე https://x.ge/a და ბარათი 4111111111111111 როგორ დავამატო განცხადება?");
    expect(out).not.toMatch(/@|\d{5}|https|555/);
    expect(out).toContain("როგორ დავამატო განცხადება");
  });
  it("drops short or non-text messages", () => {
    expect(anonymizeQuestion("გამარჯობა")).toBeNull();
    expect(anonymizeQuestion("12345 67890 !!!")).toBeNull();
    expect(anonymizeQuestion("   ")).toBeNull();
  });
  it("limits the length", () => {
    expect(anonymizeQuestion("რა ღირს განცხადების დამატება ".repeat(20))!.length).toBeLessThanOrEqual(200);
  });
});

describe("questionKey", () => {
  it("ignores case and punctuation", () => {
    expect(questionKey("How do I post?")).toBe(questionKey("how do i   post"));
    expect(questionKey("ერთი კითხვა")).not.toBe(questionKey("სხვა კითხვა"));
  });
});

describe("knowledgePrompt", () => {
  it("is empty without entries and lists entries otherwise", () => {
    expect(knowledgePrompt([])).toBe("");
    expect(knowledgePrompt([{ question: "q1 კითხვა", answer: "პასუხი ა" }])).toContain("პასუხი ა");
  });
});
