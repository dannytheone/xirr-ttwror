import { describe, it, expect } from "vitest";
import { ttwror, ttwrorPeriodReturns, type ValuationPeriod } from "../src/ttwror.js";

describe("ttwror", () => {
  it("returns 0 for a single flat period", () => {
    const result = ttwror([{ startValue: 1000, endValue: 1000, inflow: 0, outflow: 0 }]);
    expect(result).toBeCloseTo(0, 10);
  });

  it("matches a simple single-period gain with no cash flow", () => {
    const result = ttwror([{ startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 }]);
    expect(result).toBeCloseTo(0.1, 10);
  });

  it("backs an inflow out so a deposit doesn't inflate the measured return", () => {
    // Start 1000, a 500 deposit arrives, then the combined 1500 grows 10%
    // to 1650. PP formula: 1650 / (1000 + 500) − 1 = +10%, unlike a naive
    // (1650 − 1000)/1000 = 65%.
    const result = ttwror([{ startValue: 1000, endValue: 1650, inflow: 500, outflow: 0 }]);
    expect(result).toBeCloseTo(0.1, 10);
  });

  it("adds an outflow back so a withdrawal doesn't read as a loss", () => {
    // Start 1000, grows 10% to 1100, then 500 is withdrawn leaving 600.
    // PP formula: (600 + 500) / 1000 − 1 = +10%.
    const result = ttwror([{ startValue: 1000, endValue: 600, inflow: 0, outflow: 500 }]);
    expect(result).toBeCloseTo(0.1, 10);
  });

  it("chain-links multiple sub-periods multiplicatively, not additively", () => {
    // Period 1: +10% (1000 -> 1100). Period 2: +10% again (1100 -> 1210).
    const result = ttwror([
      { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
      { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
    ]);
    expect(result).toBeCloseTo(0.21, 10); // 1.1 * 1.1 - 1, not 0.2
  });

  it("reflects a loss as a negative return", () => {
    const result = ttwror([{ startValue: 1000, endValue: 900, inflow: 0, outflow: 0 }]);
    expect(result).toBeCloseTo(-0.1, 10);
  });

  it("counts a first-period gain even when starting from zero, via the inflow denominator", () => {
    // A brand-new portfolio: 500 arrives and grows to 550 within the same
    // period. PP's formula handles this (550 / (0 + 500) − 1 = +10%) where
    // the old end-of-period convention had to skip the period entirely.
    const result = ttwror([
      { startValue: 0, endValue: 550, inflow: 500, outflow: 0 },
      { startValue: 550, endValue: 605, inflow: 0, outflow: 0 },
    ]);
    expect(result).toBeCloseTo(0.21, 10);
  });

  it("skips degenerate periods with zero start and zero inflow instead of dividing by zero", () => {
    const result = ttwror([
      { startValue: 0, endValue: 0, inflow: 0, outflow: 0 },
      { startValue: 500, endValue: 550, inflow: 0, outflow: 0 },
    ]);
    expect(result).toBeCloseTo(0.1, 10);
  });
});

describe("ttwrorPeriodReturns", () => {
  it("backs the cash flows out of each individual period, not just the chained total", () => {
    // Per-period array feeding downstream risk metrics (volatility, Sharpe, drawdown).
    const returns = ttwrorPeriodReturns([
      { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
      { startValue: 1100, endValue: 1760, inflow: 500, outflow: 0 }, // (1100+500) grows 10%
    ]);
    expect(returns).toHaveLength(2);
    expect(returns[0]).toBeCloseTo(0.1, 10);
    expect(returns[1]).toBeCloseTo(0.1, 10);
  });

  it("skips degenerate zero-denominator periods", () => {
    const returns = ttwrorPeriodReturns([
      { startValue: 0, endValue: 0, inflow: 0, outflow: 0 },
      { startValue: 500, endValue: 550, inflow: 0, outflow: 0 },
    ]);
    expect(returns).toHaveLength(1);
    expect(returns[0]).toBeCloseTo(0.1, 10);
  });

  it("chain-links back into the same result as ttwror", () => {
    const periods = [
      { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
      { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
    ];
    const chained = ttwrorPeriodReturns(periods).reduce((acc, r) => acc * (1 + r), 1) - 1;
    expect(chained).toBeCloseTo(ttwror(periods), 10);
  });
});

describe("ttwror with an unvalued period", () => {
  // A real-world case: an in-kind transfer (e.g. a crypto withdrawal) moved
  // value out of the portfolio, but its size couldn't be priced. Marking the
  // period `unvalued` excludes it from the chain instead of letting it read
  // as a catastrophic loss.
  it("leaves an unmeasurable period out of the chain rather than scoring it", () => {
    const periods: ValuationPeriod[] = [
      { startValue: 700, endValue: 737.89, inflow: 0, outflow: 0 },
      // The withdrawal day: value collapses, but the outflow is unknown.
      { startValue: 737.89, endValue: 1.43, inflow: 0, outflow: 0, unvalued: true },
      { startValue: 1.43, endValue: 1.5, inflow: 0, outflow: 0 },
    ];
    expect(ttwrorPeriodReturns(periods)).toHaveLength(2);
    // Without the guard this chain lands near -99%; with it, the two
    // measurable periods are all that count.
    expect(ttwror(periods)).toBeGreaterThan(0);
  });

  it("would otherwise report a catastrophic loss for that same series", () => {
    const asIfValuedAtZero: ValuationPeriod[] = [
      { startValue: 700, endValue: 737.89, inflow: 0, outflow: 0 },
      { startValue: 737.89, endValue: 1.43, inflow: 0, outflow: 0 },
      { startValue: 1.43, endValue: 1.5, inflow: 0, outflow: 0 },
    ];
    expect(ttwror(asIfValuedAtZero)).toBeLessThan(-0.9);
  });
});
