import { describe, it, expect } from "vitest";
import { xirr } from "../src/xirr.js";

describe("xirr", () => {
  it("matches the classic Excel XIRR documentation example", () => {
    const result = xirr([
      { date: new Date("2008-01-01"), amount: -10000 },
      { date: new Date("2008-03-01"), amount: 2750 },
      { date: new Date("2008-10-30"), amount: 4250 },
      { date: new Date("2009-02-15"), amount: 3250 },
      { date: new Date("2009-04-01"), amount: 2750 },
    ]);
    expect(result).toBeCloseTo(0.373362535, 4);
  });

  it("returns 0 for a flat round-trip with no gain", () => {
    const result = xirr([
      { date: new Date("2024-01-01"), amount: -1000 },
      { date: new Date("2024-06-01"), amount: 1000 },
    ]);
    expect(result).toBeCloseTo(0, 6);
  });

  it("computes a simple annual doubling as ~100%", () => {
    const result = xirr([
      { date: new Date("2023-01-01"), amount: -1000 },
      { date: new Date("2024-01-01"), amount: 2000 },
    ]);
    expect(result).toBeCloseTo(1.0, 2);
  });

  it("throws for fewer than two cash flows", () => {
    expect(() => xirr([{ date: new Date(), amount: -100 }])).toThrow();
  });

  it("handles order-independent input (unsorted cash flows)", () => {
    const sorted = xirr([
      { date: new Date("2023-01-01"), amount: -1000 },
      { date: new Date("2024-01-01"), amount: 2000 },
    ]);
    const unsorted = xirr([
      { date: new Date("2024-01-01"), amount: 2000 },
      { date: new Date("2023-01-01"), amount: -1000 },
    ]);
    expect(unsorted).toBeCloseTo(sorted, 6);
  });
});
