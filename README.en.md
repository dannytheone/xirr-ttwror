# xirr-ttwror

Money-weighted and time-weighted portfolio return as a library. Zero dependencies, TypeScript types included.

[Deutsche Fassung](./README.md)

```bash
npm install xirr-ttwror
```

## Why it exists

XIRR and TTWROR answer different questions, and hand-rolled calculators almost always confuse or miscompute them:

- **XIRR and TTWROR are not interchangeable.** XIRR is money-weighted — a large late deposit dominates the result. TTWROR is time-weighted — it deliberately strips out deposits and withdrawals to measure the pure investment performance. A calculator that shows only one of the two and calls it "return" answers half the question.
- **TTWROR gets chain-linked additively instead of multiplicatively.** Two sub-periods of +10% each don't add up to +20% — they compound to `1.1 × 1.1 − 1 = +21%`. Adding sub-returns instead of chain-linking them systematically understates the compounding effect.
- **Deposits and withdrawals aren't backed out of the TTWROR formula.** A 500 deposit into a portfolio that subsequently grows 10% looks like `(1650 − 1000) / 1000 = 65%` under naive math — the actual figure is `1650 / (1000 + 500) − 1 = 10%`. The difference is the deposit, not the return.
- **XIRR without a bisection fallback fails on unusual cash-flow patterns.** Newton-Raphson doesn't always converge; without a fallback, the function then throws or returns `NaN` instead of still producing a result.

This library keeps the two metrics cleanly separate and gets the chain-linking/adjustment right.

## Usage

### XIRR (money-weighted)

```ts
import { xirr } from "xirr-ttwror";

// The classic example from Excel's XIRR documentation.
const result = xirr([
  { date: new Date("2008-01-01"), amount: -10000 },
  { date: new Date("2008-03-01"), amount: 2750 },
  { date: new Date("2008-10-30"), amount: 4250 },
  { date: new Date("2009-02-15"), amount: 3250 },
  { date: new Date("2009-04-01"), amount: 2750 },
]);

result; // 0.3733625335188317 (≈ 37.34%, matches Excel)
```

Outflows (investments) are negative, inflows (returns) are positive — the usual cash-flow sign convention. If Newton-Raphson fails to converge, a bisection fallback kicks in automatically.

### TTWROR (time-weighted)

```ts
import { ttwror } from "xirr-ttwror";

// Start at 1000, a 500 deposit arrives, then the combined 1500 grows 10%
// to 1650.
const result = ttwror([
  { startValue: 1000, endValue: 1650, inflow: 500, outflow: 0 },
]);

result; // 0.10000000000000009 (≈ 10%) — not the naive 65%
```

```ts
// Two sub-periods of +10% each are chain-linked multiplicatively.
const result = ttwror([
  { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
  { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
]);

result; // 0.2100000000000002 (≈ 21%), not 20%
```

### Per-period returns for risk metrics

```ts
import { ttwrorPeriodReturns } from "xirr-ttwror";

// The same cash-flow-adjusted series that ttwror chain-links, exposed
// separately for volatility, Sharpe/Sortino, max drawdown, etc.
ttwrorPeriodReturns([
  { startValue: 1000, endValue: 1100, inflow: 0, outflow: 0 },
  { startValue: 1100, endValue: 1210, inflow: 0, outflow: 0 },
]);
// [0.1, 0.1]
```

### Unvalued periods (in-kind transfers)

```ts
import { ttwror, ttwrorPeriodReturns } from "xirr-ttwror";

// A crypto transfer with no known value collapses the portfolio value
// without the size of the outflow being known. `unvalued: true` excludes
// the period from the chain instead of scoring it as a loss.
const periods = [
  { startValue: 700, endValue: 737.89, inflow: 0, outflow: 0 },
  { startValue: 737.89, endValue: 1.43, inflow: 0, outflow: 0, unvalued: true },
  { startValue: 1.43, endValue: 1.5, inflow: 0, outflow: 0 },
];

ttwrorPeriodReturns(periods).length; // 2 — the unvalued period is excluded
ttwror(periods); // > 0, instead of an artificial ~-99% collapse
```

## Conventions

| Metric | Convention |
|---|---|
| XIRR | Outflows negative, inflows positive; Newton-Raphson with bisection fallback |
| TTWROR | Portfolio Performance ClientIndex formula: `(endValue + outflow) / (startValue + inflow) − 1`, chain-linked multiplicatively |
| Date basis (XIRR) | Actual/365 |

The TTWROR formula follows the same convention as [Portfolio Performance](https://www.portfolio-performance.info/), the widely used open-source portfolio-tracking software in the German-speaking market.

## Scope

Deliberately not covered: fee/cost adjustment, benchmark comparison, annualization over multi-year periods (TWROR itself is period-spanning, not annualized). XIRR throws for fewer than two cash flows rather than returning a silent fallback value.

This library computes the two metrics correctly — it is not a substitute for full portfolio analysis.

## Contributing

A calculation bug or an edge case the tests don't cover is the most valuable report — please open an issue with a minimal reproduction.

## Origin

Extracted from [Planafolio](https://planafolio.com), a portfolio tracker with retirement planning for German private investors. The same logic powers its return calculations.

MIT licensed.
