/** From this share of the monthly plan on, a seller gets this share of their sales. */
export interface SalesBonusTier {
  minPlanPercent: number;
  ratePercent: number;
}

/** The highest reached tier applies to the whole month's sales. The server counts the same way. */
export function salesBonus(salesTmt: number, planPercent: number, tiers: SalesBonusTier[]): number {
  const reached = tiers
    .filter((t) => planPercent >= t.minPlanPercent)
    .sort((a, b) => b.minPlanPercent - a.minPlanPercent)[0];
  return reached ? Math.round((salesTmt * reached.ratePercent) / 100) : 0;
}
