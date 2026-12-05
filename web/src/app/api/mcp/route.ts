import { createMcpHandler } from "mcp-handler";
import { connection, type NextRequest } from "next/server";
import { LISTINGS_ADDRESS, MARKET_ADDRESS } from "@/lib/config";
import { registerTools } from "@/lib/mcp/tools";

/**
 * /api/mcp: a read-only MCP endpoint (Streamable HTTP, stateless) onto the same public Fuji data as /api/marketplace
 * and /pool. Four tools, no transactions, no wallet, no keys. See web/MCP.md.
 *
 * It exists only when the marketplace is on (NEXT_PUBLIC_LISTINGS_ADDRESS) **and** MCP_ENABLED=1; otherwise every
 * method answers 404, as if the route were not there.
 */
const handler = createMcpHandler(registerTools, {
  serverInfo: { name: "peshin-public-data", version: "0.1.0" },
  instructions:
    "Read-only access to Peshin's public data on Avalanche Fuji testnet: receivables, marketplace listings, the pool. Every result carries provenance (block, contracts, ids) and caveats. Test USDC only; labels are self-reported; no access control.",
});

const enabled = () => !!LISTINGS_ADDRESS && !!MARKET_ADDRESS && process.env.MCP_ENABLED === "1";

/* Per-IP limit, in memory, per server instance (the /api/marketplace pattern). An MCP session sends a few messages
   (initialize, tools/list, then the calls), so the limit is higher than the marketplace's 30 a minute. */
const PER_IP = { max: 60, windowMs: 60_000 };
const hits = new Map<string, number[]>();
function wait(ip: string) {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < PER_IP.windowMs);
  if (recent.length >= PER_IP.max) {
    hits.set(ip, recent);
    return Math.ceil((PER_IP.windowMs - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(ip, recent);
  return 0;
}

/** Same rule as the other public routes: only Vercel's x-real-ip is trusted; elsewhere every caller shares one bucket. */
function clientIp(req: NextRequest) {
  if (process.env.VERCEL !== "1") return "untrusted";
  return req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

async function route(req: NextRequest) {
  await connection();
  if (!enabled()) return new Response("Not found", { status: 404 });
  const w = wait(clientIp(req));
  if (w) return Response.json({ error: "rate-limited", retryAfter: w }, { status: 429, headers: { "Retry-After": String(w) } });
  return handler(req);
}

export { route as GET, route as POST, route as DELETE, route as OPTIONS, route as PUT, route as PATCH };
