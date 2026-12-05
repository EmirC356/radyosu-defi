import "server-only";
import { buildRows, readMarketplace, type ListingRow } from "@/lib/listings";
import { publicClient } from "./demo";

/**
 * /api/marketplace data: read from the chain on request, kept 15 s so a burst of calls costs one chain read.
 * No keys: the public client only reads (the same RPC list as the demo routes).
 */
const TTL_MS = 15_000;
/** After a failed read, wait this long before trying the chain again, so a failing RPC isn't hit on every request. */
const FAIL_MS = 5_000;
let cache: { at: number; rows: ListingRow[] } | null = null;
let failedAt = 0;
let inflight: Promise<ListingRow[]> | null = null;

export async function marketplaceRows(): Promise<{ rows: ListingRow[]; readAt: number }> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return { rows: cache.rows, readAt: cache.at };
  if (now - failedAt < FAIL_MS) throw new Error("rpc-recently-failed");
  inflight ??= readMarketplace(publicClient)
    .then(buildRows)
    .catch((err) => {
      failedAt = Date.now();
      throw err;
    })
    .finally(() => {
      inflight = null;
    });
  const rows = await inflight;
  cache = { at: Date.now(), rows };
  return { rows, readAt: cache.at };
}

/*
 * ---------- read limits (best effort, in memory, per server instance; the demo routes' per-IP pattern) ----------
 * No global cap: the 15 s cache already bounds chain reads to about four a minute, and a global cap would let one
 * caller lock everyone else out for the rest of the hour.
 */

const PER_IP = { max: 30, windowMs: 60_000 };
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

/** Seconds to wait, or 0 when the request may go ahead. */
export function marketplaceRateLimit(ip: string): number {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear();
  return allow(`ip:${ip}`, PER_IP, now);
}
