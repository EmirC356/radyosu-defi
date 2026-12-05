import "server-only";
import { createPublicClient, fallback, formatUnits, http, type Address, type PublicClient } from "viem";
import { marketAbi } from "@/lib/abi";
import { addressUrl, CHAIN, EXPLORER_URL, LISTINGS_ADDRESS, MARKET_ADDRESS, POOL_ADDRESS, POOL_SHARE_DECIMALS, RPC_URLS, USDC_DECIMALS } from "@/lib/config";
import { fetchSteps } from "@/lib/events";
import { buildRows, readMarketplace, SECTORS, type Listing, type MarketplaceData } from "@/lib/listings";
import { poolAbi } from "@/lib/poolAbi.generated";
import { discountTerms, parseReceivable, sameAddress, showAnnual, Status, wholeDays, type Receivable } from "@/lib/receivable";
import { portfolioStats, type StatsRow } from "./stats";

/**
 * Data for the read-only MCP endpoint (/api/mcp). Everything is read from the Fuji contracts at request time, through
 * the same reader as the marketplace (`readMarketplace` in lib/listings.ts), pinned to one block so every number in a
 * result comes from the same chain state. No wallet, no signing, no server settings: only the public RPC list the
 * browser uses as well.
 */
const client = createPublicClient({ chain: CHAIN, transport: fallback(RPC_URLS.map((u) => http(u))) });

export const CAVEATS = [
  "Avalanche Fuji testnet data; the token is the hackathon's test USDC and has no real value.",
  "Buyer country and sector are self-reported by whoever listed the receivable and are not verified.",
  "Open listings are samples registered by the Peshin team.",
  "This is public on-chain data. There is no per-institution access control in this demo.",
] as const;

const STATUS_NAME: Record<number, string> = {
  [Status.Registered]: "Registered",
  [Status.Confirmed]: "Confirmed",
  [Status.Funded]: "Funded",
  [Status.Repaid]: "Repaid",
  [Status.Defaulted]: "Defaulted",
};
export const STATUS_NAMES = ["Registered", "Confirmed", "Funded", "Repaid", "Defaulted"] as const;

/** An amount both ways: base units (string, exact) and a decimal string in USDC. */
export const usdc = (v: bigint) => ({ base_units: v.toString(), usdc: formatUnits(v, USDC_DECIMALS) });

/* ---------- one snapshot of the chain, pinned to a block (kept 15 s, like /api/marketplace) ---------- */

export type Snapshot = { data: MarketplaceData; openIds: Set<string>; blockNumber: bigint; blockTime: number };

const TTL_MS = 15_000;
let cache: { at: number; snap: Snapshot } | null = null;
let inflight: Promise<Snapshot> | null = null;

/** readContract and multicall at a fixed block, for the shared reader. */
function at(blockNumber: bigint) {
  return {
    readContract: (args: object) => client.readContract({ ...(args as Record<string, unknown>), blockNumber } as never),
    multicall: (args: object) => client.multicall({ ...(args as Record<string, unknown>), blockNumber } as never),
  } as unknown as Pick<PublicClient, "readContract" | "multicall">;
}

export async function snapshot(): Promise<Snapshot> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.snap;
  inflight ??= (async () => {
    const block = await client.getBlock({ blockTag: "latest" });
    const data = await readMarketplace(at(block.number));
    // The open listings, by the marketplace's own rule (listed, Registered or Confirmed, not past due).
    const openIds = new Set(buildRows(data).map((r) => String(r.id)));
    return { data, openIds, blockNumber: block.number, blockTime: Number(block.timestamp) };
  })().finally(() => {
    inflight = null;
  });
  const snap = await inflight;
  cache = { at: Date.now(), snap };
  return snap;
}

/* ---------- rows ---------- */

export type Row = ReturnType<typeof toRow>;

function toRow(r: Receivable, l: Listing | undefined, snap: Snapshot) {
  const terms = discountTerms(r, snap.blockTime);
  const funder = r.investor && !/^0x0{40}$/i.test(r.investor) ? r.investor : null;
  return {
    id: Number(r.id),
    status: STATUS_NAME[r.status] ?? String(r.status),
    face: usdc(r.faceAmount),
    discount_bps: r.discountBps,
    due_date: new Date(Number(r.dueDate) * 1000).toISOString(),
    term_days: terms.days,
    remaining_days: Math.max(0, wholeDays(Number(r.dueDate), snap.blockTime)),
    ...(showAnnual(terms.days) ? { implied_annual_rate: Math.round(terms.annual * 10_000) / 10_000 } : {}),
    seller: r.seller,
    buyer: r.buyer,
    buyer_country: l?.buyerCountry ?? null,
    sector_code: l?.sector ?? null,
    sector_name: l ? (SECTORS[l.sector] ?? String(l.sector)) : null,
    listed: !!l,
    open_listing: snap.openIds.has(String(r.id)),
    listed_at: l ? new Date(Number(l.publishedAt) * 1000).toISOString() : null,
    listed_by: l?.publishedBy ?? null,
    funder,
    funder_is_pool: !!funder && sameAddress(funder, POOL_ADDRESS),
    is_team_sample: sameAddress(l?.publishedBy ?? r.seller, snap.data.owner),
    explorer_url: `${addressUrl(MARKET_ADDRESS!)}#readContract`,
  };
}

/** Every receivable on the market as a row. A row that can't be built (an absurd due date) is left out. */
export function allRows(snap: Snapshot): Row[] {
  const rows: Row[] = [];
  for (const [key, r] of snap.data.receivables) {
    try {
      rows.push(toRow(r, snap.data.listings.get(key), snap));
    } catch {
      // left out, as on the marketplace: one absurd row must not break every answer
    }
  }
  return rows.sort((a, b) => b.id - a.id);
}

/* ---------- filters (list_receivables and portfolio_stats) ---------- */

export type RowFilters = {
  listed_only?: boolean;
  buyer_country?: string;
  sector?: number;
  status?: (typeof STATUS_NAMES)[number];
  min_face?: number;
  max_face?: number;
  max_remaining_days?: number;
  funded_by?: "wallet" | "pool" | "any";
};

export function filterRows(rows: Row[], f: RowFilters): Row[] {
  return rows.filter(
    (r) =>
      (f.listed_only === false || r.open_listing) &&
      (!f.buyer_country || r.buyer_country === f.buyer_country.toUpperCase()) &&
      (!f.sector || r.sector_code === f.sector) &&
      (!f.status || r.status === f.status) &&
      (f.min_face === undefined || Number(r.face.usdc) >= f.min_face) &&
      (f.max_face === undefined || Number(r.face.usdc) <= f.max_face) &&
      (f.max_remaining_days === undefined || r.remaining_days <= f.max_remaining_days) &&
      (!f.funded_by || f.funded_by === "any" || (f.funded_by === "pool" ? r.funder_is_pool : !!r.funder && !r.funder_is_pool)),
  );
}

export function statsOf(rows: Row[]) {
  const s = portfolioStats(
    rows.map(
      (r): StatsRow => ({
        id: r.id,
        face: BigInt(r.face.base_units),
        remainingDays: r.remaining_days,
        discountBps: r.discount_bps,
        buyer: r.buyer,
        buyerCountry: r.buyer_country,
        sectorName: r.sector_name,
        status: r.status,
      }),
    ),
  );
  const bucket = (b: { key: string; count: number; face: bigint; share: number }) => ({ key: b.key, count: b.count, face: usdc(b.face), share: b.share });
  return {
    empty: s.empty,
    count: s.count,
    total_face: usdc(s.totalFace),
    weighted_average_remaining_days: s.weightedAverageRemainingDays,
    weighted_average_discount_bps: s.weightedAverageDiscountBps,
    by_country: s.byCountry.map(bucket),
    by_sector: s.bySector.map(bucket),
    by_status: s.byStatus.map(bucket),
    top_buyers: s.topBuyers.map((b) => ({ buyer: b.buyer, count: b.count, face: usdc(b.face), share: b.share, cumulative_share: b.cumulativeShare })),
  };
}

/* ---------- history (get_receivable) ---------- */

/** Each lifecycle step's transaction, from the explorer's log index (the public RPC limits log queries to 100 blocks). */
export async function historyOf(row: Row) {
  const steps = await fetchSteps(BigInt(row.id));
  const order = ["Registered", "Confirmed", "Funded", "Repaid", "Defaulted"] as const;
  return order
    .filter((name) => steps[name])
    .map((name) => {
      const s = steps[name]!;
      const step = {
        step: name.toLowerCase(),
        tx_hash: s.hash,
        tx_url: `${EXPLORER_URL}/tx/${s.hash}`,
        block_time: s.timestamp ? new Date(s.timestamp * 1000).toISOString() : null,
        sender: s.actor,
      };
      if (name !== "Repaid") return step;
      const paidBy = sameAddress(s.actor, row.buyer) ? "buyer" : sameAddress(s.actor, row.seller) ? "seller (recourse)" : "other";
      return { ...step, paid_by: paidBy };
    });
}

/* ---------- pool (pool_summary) ---------- */

const ONE_SHARE = 10n ** BigInt(POOL_SHARE_DECIMALS);

export async function poolSummary(snap: Snapshot) {
  if (!POOL_ADDRESS || !MARKET_ADDRESS) return null;
  const blockNumber = snap.blockNumber;
  const pool = { address: POOL_ADDRESS, abi: poolAbi } as const;
  const [nav, idle, supply, sharePrice, active, maxInvoiceBps, maxBuyerBps, maxTenor, maxActive, underwriter] = await client.multicall({
    allowFailure: false,
    blockNumber,
    contracts: [
      { ...pool, functionName: "totalAssets" },
      { ...pool, functionName: "idleAssets" },
      { ...pool, functionName: "totalSupply" },
      { ...pool, functionName: "convertToAssets", args: [ONE_SHARE] },
      { ...pool, functionName: "activeInvoices" },
      { ...pool, functionName: "maxInvoiceBps" },
      { ...pool, functionName: "maxBuyerBps" },
      { ...pool, functionName: "maxTenor" },
      { ...pool, functionName: "MAX_ACTIVE" },
      { ...pool, functionName: "underwriter" },
    ],
  });
  const ids = [...(active as readonly bigint[])];
  const per = ids.length
    ? await client.multicall({
        allowFailure: false,
        blockNumber,
        contracts: ids.flatMap((id) => [
          { address: MARKET_ADDRESS!, abi: marketAbi, functionName: "getReceivable", args: [id] } as const,
          { ...pool, functionName: "invoiceValue", args: [id] } as const,
        ]),
      })
    : [];
  const exposures = ids.flatMap((id, i) => {
    const r = parseReceivable(id, per[2 * i] as never);
    if (!r) return [];
    return [
      {
        id: Number(id),
        status: STATUS_NAME[r.status] ?? String(r.status),
        buyer: r.buyer,
        due_date: new Date(Number(r.dueDate) * 1000).toISOString(),
        cost: usdc(r.fundedAmount),
        value_in_nav: usdc(per[2 * i + 1] as bigint),
      },
    ];
  });
  return {
    pool: POOL_ADDRESS,
    underwriter: underwriter as Address,
    nav: usdc(nav as bigint),
    idle_cash: usdc(idle as bigint),
    shares_outstanding: { base_units: (supply as bigint).toString(), shares: formatUnits(supply as bigint, POOL_SHARE_DECIMALS) },
    share_price: usdc(sharePrice as bigint),
    caps: {
      per_invoice_bps: Number(maxInvoiceBps),
      per_buyer_bps: Number(maxBuyerBps),
      max_tenor_days: Number(maxTenor as bigint) / 86_400,
      list_limit: Number(maxActive as bigint),
    },
    exposures,
  };
}

/* ---------- provenance (every result) ---------- */

export function provenance(snap: Snapshot, receivableIds: number[], txHashes: string[] = []) {
  return {
    chain_id: CHAIN.id,
    block_number: snap.blockNumber.toString(),
    block_time: new Date(snap.blockTime * 1000).toISOString(),
    contracts: { market: MARKET_ADDRESS, pool: POOL_ADDRESS, registry: LISTINGS_ADDRESS },
    receivable_ids: receivableIds,
    tx_hashes: txHashes,
    generated_at: new Date().toISOString(),
  };
}
