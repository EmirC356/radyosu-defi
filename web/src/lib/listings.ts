/**
 * Peshin Marketplace: shared by the /marketplace page (browser) and /api/marketplace (server).
 * One reader, one row shape, one set of filters, so the page and the endpoint can't disagree.
 *
 * Source of truth is the chain: ListingRegistry.getListing(id) for every id 1 … market.nextId() − 1, the market's
 * getReceivable(id), and market.owner() (the team's test key, mock 8) to mark the team's sample listings.
 * Contract facts (ListingRegistry.sol and its INTERFACE.md section, on the contracts session's `marketplace` branch,
 * not yet merged into main): a listing is not removed when the receivable is funded,
 * so "open" means listed and still Registered or Confirmed; past-due ones can no longer be confirmed or funded, so
 * they are left out too.
 */
import { hexToString, type Address, type PublicClient } from "viem";
import { marketAbi } from "./abi";
import { CHAIN, LISTINGS_ADDRESS, MARKET_ADDRESS, USDC_DECIMALS } from "./config";
import { registryAbi } from "./registryAbi.generated";
import { discountTerms, parseReceivable, sameAddress, showAnnual, Status, type Receivable } from "./receivable";

/** Sector codes 1 to 9, as the registry defines them. */
export const SECTORS: Record<number, string> = {
  1: "Textiles and apparel",
  2: "Automotive and parts",
  3: "Machinery",
  4: "Furniture",
  5: "Food and agriculture",
  6: "Chemicals and plastics",
  7: "Steel and metals",
  8: "Electronics",
  9: "Other",
};

/**
 * Buyer countries offered when listing: common destinations for Turkish exports. The registry accepts any two
 * capital letters; the page offers this list so a label is a real ISO 3166-1 code.
 */
export const COUNTRY_CODES = [
  "AE", "AT", "AZ", "BE", "BG", "CA", "CH", "CN", "CZ", "DE", "DK", "DZ", "EG", "ES", "FR", "GB", "GE", "GR", "HU",
  "IQ", "IT", "KZ", "LY", "MA", "NL", "PL", "PT", "RO", "RU", "SA", "SE", "UA", "US", "UZ",
] as const;

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
export function countryName(code: string): string {
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

export type ListingStatus = "registered" | "confirmed";

/** One open listing: the row the page shows and the endpoint returns. Amounts in USDC (decimal strings). */
export type ListingRow = {
  id: number;
  faceAmount: string;
  fundingAmount: string;
  termDays: number;
  dueDate: string;
  discountPct: number;
  /** Implied annual rate (simple, cost to the exporter); null for terms under 30 days, as everywhere on the site. */
  impliedAnnualPct: number | null;
  buyerCountry: string;
  buyerCountryName: string;
  sector: number;
  sectorName: string;
  status: ListingStatus;
  listedAt: string;
  listedBy: Address;
  listedByRole: "exporter" | "buyer";
  /** Listed by the team's test key (the market owner): one of the team's sample receivables, not a real invoice. */
  teamSample: boolean;
  seller: Address;
  buyer: Address;
  invoicePath: string;
};

export type Listing = { listed: boolean; buyerCountry: string; sector: number; publishedBy: Address; publishedAt: bigint };

const usdcText = (v: bigint) => {
  const s = v.toString().padStart(USDC_DECIMALS + 1, "0");
  const whole = s.slice(0, -USDC_DECIMALS);
  const frac = s.slice(-USDC_DECIMALS).replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole;
};

/** Everything the marketplace needs, read in two multicalls. */
export async function readMarketplace(client: Pick<PublicClient, "readContract" | "multicall">) {
  if (!MARKET_ADDRESS || !LISTINGS_ADDRESS) throw new Error("not-configured");
  const market = { address: MARKET_ADDRESS, abi: marketAbi } as const;
  const registry = { address: LISTINGS_ADDRESS, abi: registryAbi } as const;
  const [next, owner] = await client.multicall({
    allowFailure: false,
    contracts: [
      { ...market, functionName: "nextId" },
      { ...market, functionName: "owner" },
    ],
  });
  const ids: bigint[] = [];
  for (let id = 1n; id < (next as bigint); id++) ids.push(id);
  const results = ids.length
    ? await client.multicall({
        allowFailure: false,
        contracts: ids.flatMap((id) => [
          { ...market, functionName: "getReceivable", args: [id] } as const,
          { ...registry, functionName: "getListing", args: [id] } as const,
        ]),
      })
    : [];
  const receivables = new Map<string, Receivable>();
  const listings = new Map<string, Listing>();
  ids.forEach((id, i) => {
    const r = parseReceivable(id, results[2 * i] as Parameters<typeof parseReceivable>[1]);
    if (r) receivables.set(id.toString(), r);
    const [listed, country, sector, publishedBy, publishedAt] = results[2 * i + 1] as readonly [boolean, `0x${string}`, number, Address, bigint];
    if (listed) listings.set(id.toString(), { listed, buyerCountry: hexToString(country, { size: 2 }), sector: Number(sector), publishedBy, publishedAt: BigInt(publishedAt) });
  });
  return { receivables, listings, owner: owner as Address, chainId: CHAIN.id };
}

export type MarketplaceData = Awaited<ReturnType<typeof readMarketplace>>;

const nowSec = () => Math.floor(Date.now() / 1000);

/** Latest due date a row can show, in seconds: JavaScript dates end at 8.64e15 ms (year 275760), and anyone can register any due date. */
const MAX_DUE_SEC = 8_640_000_000_000_000 / 1000;

/**
 * The open listings: listed, Registered or Confirmed, not past due. A row that can't be built (an absurd due date
 * registered by anyone, say) is left out, so one listing can never break the page or the endpoint for everyone.
 */
export function buildRows(data: MarketplaceData): ListingRow[] {
  const rows: ListingRow[] = [];
  for (const [key, l] of data.listings) {
    const r = data.receivables.get(key);
    if (!r || (r.status !== Status.Registered && r.status !== Status.Confirmed)) continue;
    if (Number(r.dueDate) <= nowSec() || Number(r.dueDate) > MAX_DUE_SEC) continue;
    try {
      rows.push(toRow(r, l, data.owner));
    } catch {
      // left out: see above
    }
  }
  return rows;
}

function toRow(r: Receivable, l: Listing, owner: Address): ListingRow {
  const terms = discountTerms(r);
  const price = r.faceAmount - (r.faceAmount * BigInt(r.discountBps)) / 10_000n;
  return {
    id: Number(r.id),
    faceAmount: usdcText(r.faceAmount),
    fundingAmount: usdcText(price),
    termDays: terms.days,
    dueDate: new Date(Number(r.dueDate) * 1000).toISOString(),
    discountPct: r.discountBps / 100,
    impliedAnnualPct: showAnnual(terms.days) ? Math.round(terms.annual * 10_000) / 100 : null,
    buyerCountry: l.buyerCountry,
    buyerCountryName: countryName(l.buyerCountry),
    sector: l.sector,
    sectorName: SECTORS[l.sector] ?? String(l.sector),
    status: r.status === Status.Confirmed ? "confirmed" : "registered",
    listedAt: new Date(Number(l.publishedAt) * 1000).toISOString(),
    listedBy: l.publishedBy,
    listedByRole: sameAddress(l.publishedBy, r.buyer) ? "buyer" : "exporter",
    teamSample: sameAddress(l.publishedBy, owner),
    seller: r.seller,
    buyer: r.buyer,
    invoicePath: `/invoice?id=${r.id}`,
  };
}

/* ---------- filters and sorting (the page's controls and the endpoint's query parameters) ---------- */

export const SORT_KEYS = ["listed", "amount", "term", "rate", "discount"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

export type Filters = {
  country?: string;
  sector?: number;
  minAmount?: number;
  maxAmount?: number;
  minTerm?: number;
  maxTerm?: number;
  status?: ListingStatus;
  sort: SortKey;
  order: "asc" | "desc";
};

export const DEFAULT_FILTERS: Filters = { sort: "listed", order: "desc" };

export type FilterError = { param: string; message: string };

/** Query string → filters. Unknown parameters are ignored; malformed known ones are errors (the endpoint says which). */
export function parseFilters(q: URLSearchParams): { filters: Filters; errors: FilterError[] } {
  const f: Filters = { ...DEFAULT_FILTERS };
  const errors: FilterError[] = [];
  const num = (k: string) => {
    const v = q.get(k);
    if (v === null || v === "") return undefined;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) errors.push({ param: k, message: "must be a number ≥ 0" });
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const country = q.get("country")?.trim().toUpperCase();
  if (country) {
    if (/^[A-Z]{2}$/.test(country)) f.country = country;
    else errors.push({ param: "country", message: "two letters, ISO 3166-1 alpha-2 (for example DE)" });
  }
  const sector = num("sector");
  if (sector !== undefined) {
    if (Number.isInteger(sector) && SECTORS[sector]) f.sector = sector;
    else errors.push({ param: "sector", message: "an integer from 1 to 9" });
  }
  f.minAmount = num("minAmount");
  f.maxAmount = num("maxAmount");
  f.minTerm = num("minTerm");
  f.maxTerm = num("maxTerm");
  const status = q.get("status")?.trim().toLowerCase();
  if (status) {
    if (status === "registered" || status === "confirmed") f.status = status;
    else errors.push({ param: "status", message: "registered or confirmed" });
  }
  const sort = q.get("sort")?.trim();
  if (sort) {
    if ((SORT_KEYS as readonly string[]).includes(sort)) f.sort = sort as SortKey;
    else errors.push({ param: "sort", message: SORT_KEYS.join(", ") });
  }
  const order = q.get("order")?.trim();
  if (order) {
    if (order === "asc" || order === "desc") f.order = order;
    else errors.push({ param: "order", message: "asc or desc" });
  }
  return { filters: f, errors };
}

export function applyFilters(rows: ListingRow[], f: Filters): ListingRow[] {
  const out = rows.filter(
    (r) =>
      (!f.country || r.buyerCountry === f.country) &&
      (!f.sector || r.sector === f.sector) &&
      (f.minAmount === undefined || Number(r.faceAmount) >= f.minAmount) &&
      (f.maxAmount === undefined || Number(r.faceAmount) <= f.maxAmount) &&
      (f.minTerm === undefined || r.termDays >= f.minTerm) &&
      (f.maxTerm === undefined || r.termDays <= f.maxTerm) &&
      (!f.status || r.status === f.status),
  );
  const key = (r: ListingRow): number =>
    f.sort === "amount"
      ? Number(r.faceAmount)
      : f.sort === "term"
        ? r.termDays
        : f.sort === "rate"
          ? (r.impliedAnnualPct ?? 0)
          : f.sort === "discount"
            ? r.discountPct
            : Date.parse(r.listedAt);
  const dir = f.order === "asc" ? 1 : -1;
  // By rate, rows with no annual rate (terms under 30 days) go last in either order, not first as "lowest".
  const unrated = (r: ListingRow) => (f.sort === "rate" && r.impliedAnnualPct === null ? 1 : 0);
  return out.sort((a, b) => unrated(a) - unrated(b) || (key(a) - key(b)) * dir || b.id - a.id);
}
