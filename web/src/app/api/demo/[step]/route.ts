import type { NextRequest } from "next/server";
import {
  DEMO_STEPS,
  DemoError,
  POOL_DEMO_STEPS,
  rateLimit,
  runDemoStep,
  runLiveRegister,
  runPoolDemoStep,
  type DemoStep,
  type PoolDemoStep,
} from "@/lib/server/demo";

export const maxDuration = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

/**
 * Key for the per-IP limit. On Vercel (VERCEL=1) the platform sets x-real-ip to the client's public IP
 * (it is what @vercel/functions' ipAddress() reads; the docs call it identical to x-forwarded-for,
 * which Vercel overwrites to prevent spoofing). Anywhere else no proxy vouches for these headers, so
 * none is trusted and all requests share one bucket (the global limit still applies).
 */
function clientIp(req: NextRequest) {
  if (process.env.VERCEL !== "1") return "untrusted";
  const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return ip || "unknown";
}

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // no Origin header (non-browser clients): allowed, the limits still apply
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false; // e.g. "null" from a sandboxed frame
  }
}

/**
 * POST /api/demo/{confirm|fund|repay} with body {"id": "<receivable id>"}: one simulated step,
 * signed by the team's demo buyer or funder wallet. Responds with the real transaction hash.
 * POST /api/demo/register (no body): the live run's first step, signed by the demo seller wallet.
 * POST /api/demo/pool-deposit or /api/demo/pool-withdraw (no body): the demo participating institution puts a
 * small fixed amount into PeshinPool or takes its demo deposits back out (see runPoolDemoStep).
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/demo/[step]">) {
  const { step } = await ctx.params;
  try {
    // Only this site's own pages may trigger the demo wallets.
    if (!sameOrigin(req)) throw new DemoError("forbidden-origin", 403);
    // "Watch a live run": the demo seller registers a small receivable to the demo buyer (no body needed).
    if (step === "register") {
      rateLimit(clientIp(req));
      return json({ ok: true, step, ...(await runLiveRegister()) });
    }
    // Pool: the demo participating institution deposits or withdraws a small fixed amount (no body needed).
    if (POOL_DEMO_STEPS.includes(step as PoolDemoStep)) {
      rateLimit(clientIp(req));
      return json({ ok: true, step, ...(await runPoolDemoStep(step as PoolDemoStep)) });
    }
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
