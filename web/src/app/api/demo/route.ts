import { connection } from "next/server";
import { demoStatus, POOL_DEMO_AMOUNT, poolDemoStatus } from "@/lib/server/demo";

/**
 * GET /api/demo: the demo buyer and funder addresses, the face cap, and whether the wallets can act.
 * `pool` (null when there is no pool): whether the demo participating institution is allowlisted, the step
 * amount, and what its demo deposits above the recorded position are worth now.
 */
export async function GET() {
  await connection(); // always fresh: balances change with every demo step
  try {
    const [status, pool] = await Promise.all([demoStatus(), poolDemoStatus().catch(() => null)]);
    return Response.json(
      {
        ...status,
        pool: pool && {
          address: pool.address,
          isDepositor: pool.isDepositor,
          stepUsdc: POOL_DEMO_AMOUNT.toString(),
          extraUsdc: pool.extraAssets.toString(),
        },
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "rpc" }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
