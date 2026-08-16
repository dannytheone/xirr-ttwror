export type ValuationPeriod = {
  /** Portfolio value at the start of the period, before any cash flow. */
  startValue: number;
  /** Portfolio value at the end of the period. */
  endValue: number;
  /**
   * External money added during the period (a deposit). Treated as
   * arriving at the start of the period (it participates in the period's
   * performance), matching Portfolio Performance's ClientIndex convention.
   */
  inflow: number;
  /**
   * External money removed during the period (a withdrawal). Treated as
   * leaving at the end of the period — added back to the end value so the
   * removal doesn't read as a loss. Also the Portfolio Performance
   * ClientIndex convention.
   */
  outflow: number;
  /**
   * Set when an in-kind transfer fell inside this period whose value could
   * not be determined (no price for that asset on that date). The units
   * left or arrived, so the portfolio value jumps — but the size of the
   * external flow that explains the jump is unknown.
   *
   * Recording such a flow as zero would be a claim that nothing moved,
   * which turns a withdrawal into a loss. Measured on a real account: five
   * unvalued coin withdrawals on one day dropped the value from 737,89 EUR
   * to 1,43 EUR, and the resulting -99,8 % day dragged the whole
   * chain-linked return down with it.
   */
  unvalued?: boolean;
};

/**
 * Per-period returns with external cash flows backed out, using Portfolio
 * Performance's ClientIndex formula:
 *
 *   r = (endValue + outflow) / (startValue + inflow) − 1
 *
 * Inflows sit in the denominator (start-of-period money that participated
 * in the period's performance), outflows are added back to the numerator
 * (end-of-period money that left without being a loss). This is the same
 * cashflow-neutral series that `ttwror` chain-links into one headline
 * number; exposed separately so risk metrics (volatility, Sharpe/Sortino,
 * VaR, max drawdown) can be computed from genuine period-over-period
 * returns instead of the raw, cashflow-contaminated value series.
 */
export function ttwrorPeriodReturns(periods: ValuationPeriod[]): number[] {
  const returns: number[] = [];
  for (const period of periods) {
    // A period with an unquantifiable flow is skipped rather than measured.
    // Declining to state a return is honest; stating a wrong one is not.
    if (period.unvalued) continue;
    const denominator = period.startValue + period.inflow;
    if (denominator === 0) continue;
    returns.push((period.endValue + period.outflow) / denominator - 1);
  }
  return returns;
}

/**
 * Time-weighted rate of return: chain-links sub-period returns, each
 * computed with external cash flows backed out, so deposits/withdrawals
 * don't distort the measured performance (unlike a simple gain/purchase
 * ratio, which XIRR captures instead as a money-weighted return).
 */
export function ttwror(periods: ValuationPeriod[]): number {
  let compounded = 1;
  for (const r of ttwrorPeriodReturns(periods)) {
    compounded *= 1 + r;
  }
  return compounded - 1;
}
