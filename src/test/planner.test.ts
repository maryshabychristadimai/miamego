import { describe, expect, it } from "vitest";
import { currencies, gifts, isFutureDate, validatePlan } from "@/lib/planner";

const now = new Date(2026, 11, 5, 12);
const valid = { occasion: "Birthday", date: new Date(2026, 11, 6), guests: "10", budget: "200", currency: "USD" };

describe("Planner rules", () => {
  it("allows only future dates, excluding today and past days", () => {
    expect(isFutureDate(new Date(2026, 11, 4), now)).toBe(false);
    expect(isFutureDate(new Date(2026, 11, 5, 23), now)).toBe(false);
    expect(isFutureDate(new Date(2026, 11, 6), now)).toBe(true);
  });
  it("requires all planner fields", () => {
    expect(Object.keys(validatePlan({ occasion: "", date: undefined, guests: "", budget: "", currency: "" }, now))).toHaveLength(5);
    expect(validatePlan(valid, now)).toEqual({});
  });
  it("supports exactly USD, GBP, EUR, AED, and INR", () => {
    expect(currencies).toEqual(["USD", "GBP", "EUR", "AED", "INR"]);
    expect(validatePlan({ ...valid, currency: "CAD" }, now)['currency']).toBeDefined();
  });
  it("uses the requested five starting gift prices", () => {
    expect(gifts.map((gift) => gift.price)).toEqual([15, 10, 8, 12, 15]);
  });
  it("rejects fractional guest counts and nonpositive budgets", () => {
    expect(validatePlan({ ...valid, guests: "1.5", budget: "0" }, now)['guests']).toBeDefined();
    expect(validatePlan({ ...valid, budget: "0" }, now)['budget']).toBeDefined();
  });
});