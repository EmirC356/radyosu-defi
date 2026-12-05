/**
 * Portfolio arithmetic for the MCP endpoint's portfolio_stats tool. Pure and dependency-free (no imports), so Node can
 * run its unit tests directly: `npm run test:mcp`. Defined once:
 * - weights are face amounts (USDC base units);
 * - shares are of the set's total face, as fractions from 0 to 1;
 * - an empty set returns zeros and `empty: true`, never NaN.
 */

export type StatsRow = {
  id: number;
  /** Face amount in USDC base units (6 decimals). */
  face: bigint;
  remainingDays: number;
  discountBps: number;
  buyer: string;
  buyerCountry: string | null;
  sectorName: string | null;
  status: string;
};

export type Bucket = { key: string; count: number; face: bigint; share: number };
export type TopBuyer = { buyer: string; count: number; face: bigint; share: number; cumulativeShare: number };

export type PortfolioStats = {
  empty: boolean;
  count: number;
  totalFace: bigint;
  weightedAverageRemainingDays: number;
  weightedAverageDiscountBps: number;
  byCountry: Bucket[];
  bySector: Bucket[];
  byStatus: Bucket[];
  topBuyers: TopBuyer[];
};

/** Rounded to `dp` decimal places, as a number (shares and averages are reported to a fixed precision). */
export const round = (x: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
};

/** Σ(weight × value) / Σ weight. Zero when the weights sum to zero (an empty set), never NaN. */
export function weightedAverage(items: { weight: bigint; value: number }[]): number {
  let total = 0n;
  let sum = 0;
  for (const { weight, value } of items) {
    total += weight;
    sum += Number(weight) * value;
  }
  return total === 0n ? 0 : sum / Number(total);
}

/** part / total as a fraction; zero when the total is zero. */
export const shareOf = (part: bigint, total: bigint) => (total === 0n ? 0 : Number(part) / Number(total));

/** Groups by key, largest face first; ties by key, so the order is deterministic. */
export function groupBy(rows: StatsRow[], keyOf: (r: StatsRow) => string, total: bigint): Bucket[] {
  const m = new Map<string, { count: number; face: bigint }>();
  for (const r of rows) {
    const k = keyOf(r);
    const b = m.get(k) ?? { count: 0, face: 0n };
    b.count += 1;
    b.face += r.face;
    m.set(k, b);
  }
  return [...m.entries()]
    .map(([key, b]) => ({ key, count: b.count, face: b.face, share: round(shareOf(b.face, total), 6) }))
    .sort((a, b) => (a.face === b.face ? a.key.localeCompare(b.key) : a.face > b.face ? -1 : 1));
}

/**
 * The `n` largest buyers by face (default five), each with its share of the total and the cumulative share. Ties on
 * face are broken by address (lowercase, ascending), so the same data always gives the same top five.
 */
export function topBuyers(rows: StatsRow[], total: bigint, n = 5): TopBuyer[] {
  const buckets = groupBy(rows, (r) => r.buyer.toLowerCase(), total);
  let cum = 0n;
  return buckets.slice(0, n).map((b) => {
    cum += b.face;
    return { buyer: b.key, count: b.count, face: b.face, share: b.share, cumulativeShare: round(shareOf(cum, total), 6) };
  });
}

export function portfolioStats(rows: StatsRow[]): PortfolioStats {
  const totalFace = rows.reduce((s, r) => s + r.face, 0n);
  return {
    empty: rows.length === 0,
    count: rows.length,
    totalFace,
    weightedAverageRemainingDays: round(weightedAverage(rows.map((r) => ({ weight: r.face, value: r.remainingDays }))), 2),
    weightedAverageDiscountBps: round(weightedAverage(rows.map((r) => ({ weight: r.face, value: r.discountBps }))), 2),
    byCountry: groupBy(rows, (r) => r.buyerCountry ?? "unlabelled", totalFace),
    bySector: groupBy(rows, (r) => r.sectorName ?? "unlabelled", totalFace),
    byStatus: groupBy(rows, (r) => r.status, totalFace),
    topBuyers: topBuyers(rows, totalFace),
  };
}
