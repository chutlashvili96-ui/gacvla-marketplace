import { describe, expect, it } from "vitest";
import { normalizePhone, telegramLink, whatsappLink } from "@/lib/contact-links";

describe("contact links", () => {
  it("normalizes Georgian numbers", () => {
    expect(normalizePhone("555 12 34 56")).toBe("995555123456");
    expect(normalizePhone("0555123456")).toBe("995555123456");
    expect(normalizePhone("+995 (555) 12-34-56")).toBe("995555123456");
    expect(normalizePhone("00995555123456")).toBe("995555123456");
  });
  it("rejects junk", () => {
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
  });
  it("builds links", () => {
    expect(whatsappLink("555123456", "hi there")).toBe("https://wa.me/995555123456?text=hi%20there");
    expect(telegramLink("giorgi_ge", "555123456")).toBe("https://t.me/giorgi_ge");
    expect(telegramLink(null, "555123456")).toBe("https://t.me/+995555123456");
    expect(telegramLink("bad name", null)).toBeNull();
  });
});
