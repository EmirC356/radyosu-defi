/*
 * A read kept for a short time, with concurrent callers sharing one read in flight. Pure, so it can be
 * unit-tested: scripts/demo-limits.test.mjs. A failed read is not kept: the next call tries again.
 */
export function ttlCached<T>(read: () => Promise<T>, ttlMs: number, now: () => number = Date.now): () => Promise<T> {
  let cache: { at: number; value: T } | null = null;
  let inflight: Promise<T> | null = null;
  return () => {
    if (cache && now() - cache.at < ttlMs) return Promise.resolve(cache.value);
    inflight ??= read()
      .then((value) => {
        cache = { at: now(), value };
        return value;
      })
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };
}
