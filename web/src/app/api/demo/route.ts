import { connection } from "next/server";
import { demoStatusCached } from "@/lib/server/demo";

/** GET /api/demo: the demo buyer and funder addresses, the face cap, and whether the wallets can act. */
export async function GET() {
  await connection(); // per request, never prerendered; the chain reads behind it are kept for 5 s
  try {
    return Response.json(await demoStatusCached(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "rpc" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
