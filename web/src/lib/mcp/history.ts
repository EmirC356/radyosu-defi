/**
 * A receivable's history for the MCP endpoint's get_receivable tool: its lifecycle steps in the order they happened
 * on chain, each with the role of the address that acted. Pure and dependency-free (no imports), so Node can run its
 * unit tests directly: `npm run test:mcp`.
 *
 * Order: by block number, then log index within the block (the order the chain executed them). A receivable can be
 * Defaulted and later Repaid (late payment by the buyer, or the seller under recourse), so the order is read from the
 * chain, never assumed from the lifecycle.
 *
 * Roles, by what the market contract (InvoiceMarket.sol) allows:
 * - registered: only the seller can register; confirmed: only the buyer can confirm.
 * - funded: the funder, either the pool (PeshinPool) or a single funder's wallet. When the pool funded, the
 *   transaction was sent by the pool's underwriter (only the underwriter can make the pool fund), shown as tx_from.
 * - repaid: only the buyer, or the seller after a default (recourse), can repay.
 * - defaulted: anyone may mark a default once the due date plus the grace period has passed; the sender is matched
 *   against the receivable's parties (the pool and its underwriter only when the pool funded it), and an unrelated
 *   address is a third party.
 * The pool's underwriter can change (setUnderwriter), so it is the underwriter at the step's own block that counts.
 */

export type StepName = "Registered" | "Confirmed" | "Funded" | "Repaid" | "Defaulted";

export type StepInput = {
  hash: string;
  timestamp: number | null;
  actor: string | null;
  blockNumber: number | null;
  logIndex: number | null;
};

export type Parties = {
  seller: string;
  buyer: string;
  /** Who funded (the receivable's investor), or null if not funded. */
  funder: string | null;
  pool: string | null;
  /**
   * The pool's underwriter at each step's block (it can change). null: no pool; a missing entry: not read (the
   * block is unknown or the read failed), so a sender that matches no other party gets no role rather than a guess.
   */
  underwriterAt: Partial<Record<StepName, string | null>>;
  /** The funded step's transaction sender, when the pool funded (read from the transaction). */
  fundedTxFrom?: string | null;
};

export const THIRD_PARTY_DEFAULT = "third party; anyone may mark a default after the grace period";

const LIFECYCLE: StepName[] = ["Registered", "Confirmed", "Funded", "Repaid", "Defaulted"];

const same = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

/** Chain order: block number, then log index; a step missing either sorts after the known ones, then by lifecycle. */
export function chainOrder(steps: Partial<Record<StepName, StepInput>>): StepName[] {
  const key = (n: StepName) => steps[n]!;
  return LIFECYCLE.filter((n) => steps[n]).sort((a, b) => {
    const x = key(a);
    const y = key(b);
    const bx = x.blockNumber ?? Number.POSITIVE_INFINITY;
    const by = y.blockNumber ?? Number.POSITIVE_INFINITY;
    if (bx !== by) return bx < by ? -1 : 1;
    const ix = x.logIndex ?? Number.POSITIVE_INFINITY;
    const iy = y.logIndex ?? Number.POSITIVE_INFINITY;
    if (ix !== iy) return ix < iy ? -1 : 1;
    return LIFECYCLE.indexOf(a) - LIFECYCLE.indexOf(b);
  });
}

/**
 * The roles an address holds on this receivable, in a fixed order; empty if none. The pool and its underwriter are
 * parties only to a receivable the pool funded; on any other they are unrelated addresses.
 */
function rolesOf(addr: string, p: Parties, underwriter: string | null | undefined): string[] {
  const roles: string[] = [];
  const poolFunded = same(p.funder, p.pool);
  if (same(addr, p.seller)) roles.push("seller");
  if (same(addr, p.buyer)) roles.push("buyer");
  if (poolFunded && same(addr, p.pool)) roles.push("pool");
  if (poolFunded && same(addr, underwriter)) roles.push("underwriter");
  if (same(addr, p.funder) && !same(addr, p.pool)) roles.push("funder (wallet)");
  return roles;
}

/** The sender's role for one step, or null if the sender is unknown. */
export function senderRole(step: StepName, actor: string | null, p: Parties): string | null {
  if (!actor) return null;
  switch (step) {
    case "Registered":
      return "seller";
    case "Confirmed":
      return "buyer";
    case "Funded":
      return same(actor, p.pool) ? "pool" : "funder (wallet)";
    case "Repaid":
      return same(actor, p.buyer) ? "buyer" : same(actor, p.seller) ? "seller (recourse)" : null;
    case "Defaulted": {
      const roles = rolesOf(actor, p, p.underwriterAt.Defaulted);
      if (roles.length) return roles.join(" and ");
      // The pool funded but its underwriter at that block couldn't be read: no role rather than a guess.
      return same(p.funder, p.pool) && p.underwriterAt.Defaulted === undefined ? null : THIRD_PARTY_DEFAULT;
    }
  }
}

export type HistoryStep = {
  step: string;
  block_number: number | null;
  log_index: number | null;
  tx_hash: string;
  tx_url: string;
  block_time: string | null;
  sender: string | null;
  sender_role: string | null;
  tx_from?: string;
  tx_from_role?: string;
  paid_by?: string;
};

export function buildHistory(steps: Partial<Record<StepName, StepInput>>, p: Parties, explorerUrl: string): HistoryStep[] {
  return chainOrder(steps).map((name) => {
    const s = steps[name]!;
    const out: HistoryStep = {
      step: name.toLowerCase(),
      block_number: s.blockNumber,
      log_index: s.logIndex,
      tx_hash: s.hash,
      tx_url: `${explorerUrl}/tx/${s.hash}`,
      block_time: s.timestamp ? new Date(s.timestamp * 1000).toISOString() : null,
      sender: s.actor,
      sender_role: senderRole(name, s.actor, p),
    };
    if (name === "Funded" && same(s.actor, p.pool) && p.fundedTxFrom) {
      out.tx_from = p.fundedTxFrom;
      if (same(p.fundedTxFrom, p.underwriterAt.Funded)) out.tx_from_role = "underwriter";
    }
    if (name === "Repaid") out.paid_by = same(s.actor, p.buyer) ? "buyer" : same(s.actor, p.seller) ? "seller (recourse)" : "other";
    return out;
  });
}
