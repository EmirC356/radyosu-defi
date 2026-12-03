import { connection } from "next/server";
import { demoStatus } from "@/lib/server/demo";

/** GET /api/demo: the demo buyer and funder addresses, the face cap, and whether the wallets can act. */
export async function GET() {
  await connection(); // always fresh: balances change with every demo step
  try {
    return Response.json(await demoStatus(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "rpc" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
