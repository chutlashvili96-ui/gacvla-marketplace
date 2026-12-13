import { describe, expect, it } from "vitest";
import { parseRegisterFilters, registerQuery } from "@/lib/admin/listing-register";

describe("admin listing register filters", () => {
  it("keeps valid filters and accepts a number written with №", () => {
    const { filters, page } = parseRegisterFilters({ number: "№ 1024", owner: " nino ", status: "active", page: "3" });
    expect(filters).toEqual({ number: "1024", owner: "nino", status: "active" });
    expect(page).toBe(3);
  });

  it("drops values that would break the database query", () => {
    const { filters, page } = parseRegisterFilters({ number: "abc", owner_id: "1", from: "2026-02-31", to: "x", min_price: "-1", type: "car", page: "0" });
    expect(filters).toEqual({});
    expect(page).toBe(1);
  });

  it("builds an address that reads back to the same filters", () => {
    const filters = { q: "წიგნი & სხვა", city: "tbilisi" };
    const params = Object.fromEntries(new URLSearchParams(registerQuery(filters, 2)));
    expect(parseRegisterFilters(params)).toEqual({ filters, page: 2 });
  });
});
