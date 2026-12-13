import { describe, expect, it } from "vitest";
import { buildXlsx } from "@/lib/admin/xlsx";

describe("admin Excel export", () => {
  it("writes a zip with the cells, keeping user text as text", () => {
    const file = buildXlsx("სია", ["№", "სათაური"], [[1001, '=HYPERLINK("x") <b> & \u0001'], [1002, null]], [8, 30]);
    const text = file.toString("utf8");
    expect(file.subarray(0, 4).toString("binary")).toBe("PK\x03\x04");
    expect(text).toContain('<c r="A2"><v>1001</v></c>');
    expect(text).toContain('t="inlineStr"><is><t xml:space="preserve">=HYPERLINK(&quot;x&quot;) &lt;b&gt; &amp; </t>');
    expect(text).not.toContain("<f>");
    expect(text).toContain('<autoFilter ref="A1:B3"/>');
  });
});
