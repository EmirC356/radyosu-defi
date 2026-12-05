/*
 * Abuse limits for the demo routes (best effort: in memory, per server instance). Pure, so it can be
 * unit-tested: scripts/demo-limits.test.mjs.
 *
 * Two budgets:
 * - per IP: counted for every request, before any chain read;
 * - the whole instance: counted only when a demo wallet is about to sign. A request that is refused first
 *   (unknown id, wrong status, not the demo buyer, over the cap) does not use it, so one client sending
 *   refused requests cannot use up the budget every other visitor shares.
 */
/** Requests one live run makes: register, confirm, fund, repay. */
export const RUN_REQUESTS = 4;
// Sized for a venue where many people share one public address: 15 complete live runs per 10 minutes from one
// address. The instance-wide budget leaves room for a second address at the same rate.
export const PER_IP = { max: 15 * RUN_REQUESTS, windowMs: 10 * 60_000 };
export const GLOBAL = { max: 30 * RUN_REQUESTS, windowMs: 10 * 60_000 };
const MAX_KEYS = 5_000;
const GLOBAL_KEY = "global";

const hits = new Map<string, number[]>();

function allow(key: string, { max, windowMs }: { max: number; windowMs: number }, now: number) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return Math.ceil((windowMs - (now - recent[0])) / 1000);
  }
  recent.push(now);
  hits.set(key, recent);
  return 0;
}

/** Seconds this IP must wait, or 0 when the request may go ahead (and is counted). */
export function ipWait(ip: string, now = Date.now()): number {
  // Keep memory bounded, but never forget the instance-wide count: many distinct IPs must not reset it.
  if (hits.size > MAX_KEYS) for (const k of [...hits.keys()]) if (k !== GLOBAL_KEY) hits.delete(k);
  return allow(`ip:${ip}`, PER_IP, now);
}

/** Seconds to wait for the instance-wide budget, or 0 when a demo wallet may sign (and the send is counted). */
export function globalWait(now = Date.now()): number {
  return allow(GLOBAL_KEY, GLOBAL, now);
}

/** Tests only. */
export function resetLimits() {
  hits.clear();
}
