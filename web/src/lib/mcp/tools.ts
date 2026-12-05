import "server-only";
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { allRows, CAVEATS, filterRows, historyOf, poolSummary, provenance, snapshot, statsOf, STATUS_NAMES } from "./data";

/**
 * The MCP endpoint's four read-only tools (web/MCP.md). Each returns one JSON text block: { data, provenance, caveats }.
 * Nothing here sends a transaction or reads a key.
 */

const filters = {
  listed_only: z
    .boolean()
    .optional()
    .describe("Default true: only open marketplace listings (listed, Registered or Confirmed, not past due), the same set as /api/marketplace. False: every receivable on the market. Open listings are never Funded, Repaid or Defaulted, so to filter by those statuses or by funded_by, set listed_only to false."),
  buyer_country: z
    .string()
    .regex(/^[A-Za-z]{2}$/)
    .optional()
    .describe("Buyer's country, ISO 3166-1 alpha-2 (e.g. DE). Self-reported by whoever listed; unlisted receivables have none."),
  sector: z.number().int().min(1).max(9).optional().describe("Sector code 1-9 (1 Textiles and apparel … 9 Other). Self-reported."),
  status: z.enum(STATUS_NAMES).optional(),
  min_face: z.number().min(0).optional().describe("Minimum face amount, in test USDC."),
  max_face: z.number().min(0).optional().describe("Maximum face amount, in test USDC."),
  max_remaining_days: z.number().min(0).optional().describe("At most this many whole days until the due date."),
  funded_by: z.enum(["wallet", "pool", "any"]).optional().describe("wallet: funded by a single funder's wallet; pool: funded by PeshinPool; any (default): no filter."),
};

const result = (body: { data: unknown; provenance: unknown }) => ({
  content: [{ type: "text" as const, text: JSON.stringify({ ...body, caveats: CAVEATS }, null, 2) }],
});

const failure = (message: string) => ({
  isError: true,
  content: [{ type: "text" as const, text: JSON.stringify({ error: message, caveats: CAVEATS }) }],
});

/** One wrapper so every tool answers the same way when the chain can't be read. */
const guarded =
  <A,>(fn: (args: A) => Promise<ReturnType<typeof result> | ReturnType<typeof failure>>) =>
  async (args: A) => {
    try {
      return await fn(args);
    } catch {
      return failure("Could not read the Fuji contracts just now (RPC or explorer error). Try again in a few seconds.");
    }
  };

export function registerTools(server: McpServer) {
  server.registerTool(
    "list_receivables",
    {
      title: "List receivables",
      description:
        "Read-only. Receivables on Peshin's Avalanche Fuji testnet market, newest first, with optional filters. Amounts are the hackathon's test USDC (no real value; no other currency). By default only open marketplace listings. Country and sector are self-reported and unverified; there is no insurance or verification status.",
      inputSchema: z.object({ ...filters, limit: z.number().int().min(1).max(200).optional().describe("Default 50, max 200.") }),
    },
    guarded(async (args) => {
      const snap = await snapshot();
      const matching = filterRows(allRows(snap), args);
      const rows = matching.slice(0, args.limit ?? 50);
      return result({
        data: { total_matching: matching.length, returned: rows.length, rows },
        provenance: provenance(snap, rows.map((r) => r.id)),
      });
    }),
  );

  server.registerTool(
    "get_receivable",
    {
      title: "Get one receivable",
      description:
        "Read-only. One receivable by id, with its history: each lifecycle step (registered, confirmed, funded, repaid, defaulted) in the order it happened on chain (block number, then log index; a default can come before a late repayment), with its transaction hash, block time, sender and the sender's role (seller, buyer, pool, underwriter at that step's block, funder wallet; a default marked by an unrelated address is a third party, since anyone may mark a default after the grace period). For a pool-funded step, tx_from is the underwriter who sent it. For a repaid receivable, who paid (buyer, or seller under recourse).",
      inputSchema: z.object({ id: z.number().int().min(1) }),
    },
    guarded(async ({ id }) => {
      const snap = await snapshot();
      const row = allRows(snap).find((r) => r.id === id);
      if (!row) return failure(`No receivable with id ${id} on the market at block ${snap.blockNumber}.`);
      const history = await historyOf(row);
      return result({
        data: { ...row, history },
        provenance: provenance(snap, [id], history.map((h) => h.tx_hash)),
      });
    }),
  );

  server.registerTool(
    "pool_summary",
    {
      title: "Pool summary",
      description:
        "Read-only. PeshinPool (the ERC-4626 test-USDC vault): NAV, idle cash, shares outstanding, share price, its caps (per invoice, per buyer, max tenor) and list limit, and every receivable it has funded (read from the market, as on the /pool page, so repaid and defaulted ones stay listed) with its status, cost, whether the pool still tracks it, and its current value in NAV (zero once repaid, defaulted or overdue past grace).",
      inputSchema: z.object({}),
    },
    guarded(async () => {
      const snap = await snapshot();
      const pool = await poolSummary(snap);
      if (!pool) return failure("No pool is configured on this deployment.");
      return result({ data: pool, provenance: provenance(snap, pool.exposures.map((e) => e.id)) });
    }),
  );

  server.registerTool(
    "portfolio_stats",
    {
      title: "Portfolio statistics",
      description:
        "Read-only. Totals for the receivables matching the same filters as list_receivables (all of them, no limit): count, total face, face-weighted average remaining days and discount, breakdowns by country, sector and status, and the five largest buyers by face with their share and cumulative share. Shares are fractions of total face (0 to 1). An empty set returns zeros and empty: true.",
      inputSchema: z.object(filters),
    },
    guarded(async (args) => {
      const snap = await snapshot();
      const matching = filterRows(allRows(snap), args);
      return result({ data: statsOf(matching), provenance: provenance(snap, matching.map((r) => r.id)) });
    }),
  );
}
