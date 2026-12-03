import type { NextRequest } from "next/server";
import { DEMO_STEPS, DemoError, rateLimit, runDemoStep, type DemoStep } from "@/lib/server/demo";

export const maxDuration = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

function clientIp(req: NextRequest) {
  // On Vercel the platform sets these; locally they are absent and every request is "local".
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

/**
 * POST /api/demo/{confirm|fund|repay} with body {"id": "<receivable id>"}: one simulated step,
 * signed by the team's demo buyer or funder wallet. Responds with the real transaction hash.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/demo/[step]">) {
  const { step } = await ctx.params;
  try {
    // Only this site's own pages may trigger the demo wallets.
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) throw new DemoError("forbidden-origin", 403);
    if (!DEMO_STEPS.includes(step as DemoStep)) throw new DemoError("bad-request", 404);

    const body = (await req.json().catch(() => null)) as { id?: unknown } | null;
    const rawId = typeof body?.id === "string" || typeof body?.id === "number" ? String(body.id) : "";
    if (!/^[1-9]\d{0,9}$/.test(rawId)) throw new DemoError("bad-request", 400);

    rateLimit(clientIp(req));
    const out = await runDemoStep(step as DemoStep, BigInt(rawId));
    return json({ ok: true, step, ...out });
  } catch (err) {
    if (err instanceof DemoError) {
      const headers: Record<string, string> = err.extra.retryAfter ? { "Retry-After": err.extra.retryAfter } : {};
      return json({ ok: false, code: err.code, ...err.extra }, err.httpStatus, headers);
    }
    console.error("demo step failed", step, err instanceof Error ? err.message.split("\n")[0] : err);
    return json({ ok: false, code: "rpc" }, 502);
  }
}
