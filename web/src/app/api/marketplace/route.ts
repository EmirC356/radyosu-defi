import { connection, type NextRequest } from "next/server";
import { CHAIN, LISTINGS_ADDRESS, MARKET_ADDRESS } from "@/lib/config";
import { applyFilters, parseFilters } from "@/lib/listings";
import { marketplaceRateLimit, marketplaceRows } from "@/lib/server/marketplace";

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", ...headers } });

/** Same rule as the demo routes: only Vercel's x-real-ip is trusted; elsewhere every caller shares one bucket. */
function clientIp(req: NextRequest) {
  if (process.env.VERCEL !== "1") return "untrusted";
  const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "unknown";
}

/**
 * GET /api/marketplace: the open marketplace listings as JSON, read from the chain (15 s cache). Read-only, no keys.
 * Query parameters: country, sector, minAmount, maxAmount, minTerm, maxTerm, status, sort, order.
 * Without NEXT_PUBLIC_LISTINGS_ADDRESS this route does not exist (404).
 */
export async function GET(req: NextRequest) {
  await connection();
  if (!LISTINGS_ADDRESS || !MARKET_ADDRESS) return new Response("Not found", { status: 404 });
  const wait = marketplaceRateLimit(clientIp(req));
  if (wait) return json({ error: "rate-limited", retryAfter: wait }, 429, { "Retry-After": String(wait) });
  const q = req.nextUrl.searchParams;
  const format = q.get("format");
  if (format && format !== "json") return json({ error: "bad-request", errors: [{ param: "format", message: "JSON only" }] }, 400);
  const { filters, errors } = parseFilters(q);
  if (errors.length) return json({ error: "bad-request", errors }, 400);
  try {
    const { rows, readAt } = await marketplaceRows();
    const out = applyFilters(rows, filters);
    return json({
      chainId: CHAIN.id,
      market: MARKET_ADDRESS,
      registry: LISTINGS_ADDRESS,
      readAt: new Date(readAt).toISOString(),
      note: "Demo samples on Avalanche Fuji. Country and sector are self-reported by whoever listed and are not verified.",
      filters,
      count: out.length,
      listings: out,
    });
  } catch {
    return json({ error: "rpc" }, 502);
  }
}

/**
 * Every other method: without the setting the route doesn't exist at all (404, as before the marketplace), instead
 * of Next's automatic OPTIONS 204 or a 405 that would give it away. With the setting: GET only.
 */
function other(req: NextRequest) {
  if (!LISTINGS_ADDRESS || !MARKET_ADDRESS) return new Response("Not found", { status: 404 });
  const allow = { Allow: "GET, HEAD, OPTIONS", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Access-Control-Allow-Headers": "*" };
  return req.method === "OPTIONS" ? new Response(null, { status: 204, headers: allow }) : new Response("Method not allowed", { status: 405, headers: allow });
}
export { other as OPTIONS, other as POST, other as PUT, other as PATCH, other as DELETE };
