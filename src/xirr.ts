export type CashFlow = { date: Date; amount: number };

const MS_PER_DAY = 1000 * 60 * 60 * 24;
const MAX_ITERATIONS = 100;
const TOLERANCE = 1e-7;

function yearsBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / MS_PER_DAY / 365;
}

function npv(cashFlows: CashFlow[], rate: number): number {
  const t0 = cashFlows[0].date;
  return cashFlows.reduce(
    (sum, cf) => sum + cf.amount / Math.pow(1 + rate, yearsBetween(t0, cf.date)),
    0,
  );
}

function dnpv(cashFlows: CashFlow[], rate: number): number {
  const t0 = cashFlows[0].date;
  return cashFlows.reduce((sum, cf) => {
    const t = yearsBetween(t0, cf.date);
    if (t === 0) return sum;
    return sum - (t * cf.amount) / Math.pow(1 + rate, t + 1);
  }, 0);
}

/**
 * XIRR via Newton-Raphson, falling back to bisection if it fails to
 * converge (e.g. pathological cash flow patterns).
 */
export function xirr(cashFlows: CashFlow[], guess = 0.1): number {
  if (cashFlows.length < 2) {
    throw new Error("xirr requires at least two cash flows");
  }
  const sorted = [...cashFlows].sort((a, b) => a.date.getTime() - b.date.getTime());

  let rate = guess;
  for (let i = 0; i < MAX_ITERATIONS; i++) {
    const f = npv(sorted, rate);
    const df = dnpv(sorted, rate);
    if (!Number.isFinite(f) || !Number.isFinite(df) || Math.abs(df) < 1e-14) break;
    const nextRate = rate - f / df;
    if (!Number.isFinite(nextRate) || nextRate <= -1) break;
    if (Math.abs(nextRate - rate) < TOLERANCE) return nextRate;
    rate = nextRate;
  }

  return bisectionXirr(sorted);
}

function bisectionXirr(cashFlows: CashFlow[]): number {
  let low = -0.999;
  let high = 10;
  let flow = npv(cashFlows, low);
  const highFlow = npv(cashFlows, high);
  if (Number.isNaN(flow) || Number.isNaN(highFlow) || flow * highFlow > 0) {
    throw new Error("xirr did not converge for the given cash flows");
  }

  for (let i = 0; i < 200; i++) {
    const mid = (low + high) / 2;
    const midFlow = npv(cashFlows, mid);
    if (Math.abs(midFlow) < TOLERANCE) return mid;
    if (flow * midFlow < 0) {
      high = mid;
    } else {
      low = mid;
      flow = midFlow;
    }
  }
  return (low + high) / 2;
}
