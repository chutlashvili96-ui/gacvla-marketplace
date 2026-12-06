import { describe, expect, it } from "vitest";
import { parseListingForm, type ListingRules } from "@/lib/validation/listing";

const launch: ListingRules = { paymentsEnabled: false, enabledListingTypes: ["exchange", "free"], hiddenCategorySlugs: ["services"] };

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
const valid = { type: "free", category: "books", title: "საბავშვო წიგნები", city: "tbilisi" };

describe("parseListingForm in launch mode", () => {
  it("accepts a valid free listing", () => {
    expect(parseListingForm(form(valid), launch).ok).toBe(true);
  });
  it("rejects selling while it is disabled", () => {
    expect(parseListingForm(form({ ...valid, type: "sell", price: "10" }), launch)).toEqual({ ok: false, field: "type" });
  });
  it("rejects a hidden category", () => {
    expect(parseListingForm(form({ ...valid, category: "services" }), launch)).toEqual({ ok: false, field: "category" });
  });
  it("requires what an exchange is for", () => {
    expect(parseListingForm(form({ ...valid, type: "exchange" }), launch)).toEqual({ ok: false, field: "exchangeFor" });
    expect(parseListingForm(form({ ...valid, type: "exchange", exchangeFor: "სათამაშოებში" }), launch).ok).toBe(true);
  });
  it("checks title length and unknown city", () => {
    expect(parseListingForm(form({ ...valid, title: "აბ" }), launch)).toEqual({ ok: false, field: "title" });
    expect(parseListingForm(form({ ...valid, city: "atlantis" }), launch)).toEqual({ ok: false, field: "city" });
  });
  it("drops any price while payments are off", () => {
    const result = parseListingForm(form({ ...valid, price: "10" }), launch);
    expect(result.ok && result.value.price_gel).toBe(null);
  });
  it("accepts a district typed by the user", () => {
    const r = parseListingForm(form({ ...valid, city: "batumi", district: "other", districtCustom: "  ბარცხანა " }), launch);
    expect(r.ok && r.value.district_custom).toBe("ბარცხანა");
    expect(r.ok && r.value.district_slug).toBeNull();
    expect(parseListingForm(form({ ...valid, district: "other", districtCustom: "ა" }), launch)).toEqual({ ok: false, field: "district" });
    const listed = parseListingForm(form({ ...valid, district: "vake", districtCustom: "ignored" }), launch);
    expect(listed.ok && listed.value.district_custom).toBeNull();
  });
});
