// Unit tests for the demo routes' abuse limits (src/lib/server/demoLimits.ts) and the GET /api/demo cache
// (src/lib/server/ttlCache.ts). Node runs the TypeScript directly:
//   npm run test:limits
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { GLOBAL, PER_IP, RUN_REQUESTS, globalWait, ipWait, resetLimits } from "../src/lib/server/demoLimits.ts";
import { ttlCached } from "../src/lib/server/ttlCache.ts";

const T0 = 1_800_000_000_000;
beforeEach(resetLimits);

test("an IP gets PER_IP.max requests per window, then waits", () => {
  for (let i = 0; i < PER_IP.max; i++) assert.equal(ipWait("1.1.1.1", T0 + i), 0);
  assert.ok(ipWait("1.1.1.1", T0 + PER_IP.max) > 0);
  assert.equal(ipWait("2.2.2.2", T0 + PER_IP.max), 0, "another IP is not affected");
  assert.equal(ipWait("1.1.1.1", T0 + PER_IP.windowMs + PER_IP.max), 0, "allowed again after the window");
});

test("refused requests (per-IP check only) never use the instance-wide budget", () => {
  // Before the fix every request counted against the 60-an-hour budget, so six clients sending requests
  // for an unknown id shut every visitor out for an hour.
  for (let ip = 0; ip < 50; ip++) for (let i = 0; i < PER_IP.max; i++) ipWait(`10.0.0.${ip}`, T0);
  for (let i = 0; i < GLOBAL.max; i++) assert.equal(globalWait(T0 + 1), 0, `send ${i + 1} is still allowed`);
});

test("the instance-wide budget allows GLOBAL.max sends per window", () => {
  for (let i = 0; i < GLOBAL.max; i++) assert.equal(globalWait(T0 + i), 0);
  assert.ok(globalWait(T0 + GLOBAL.max) > 0);
  assert.equal(globalWait(T0 + GLOBAL.windowMs + GLOBAL.max), 0);
});

test("many distinct IPs do not reset the instance-wide count", () => {
  for (let i = 0; i < GLOBAL.max; i++) globalWait(T0);
  for (let i = 0; i < 6_000; i++) ipWait(`ip-${i}`, T0 + 1); // crosses the 5,000-key bound
  assert.ok(globalWait(T0 + 2) > 0, "still over budget after the map was trimmed");
});

test("one address can do 15 complete live runs in 10 minutes, and the 16th waits", () => {
  for (let run = 0; run < 15; run++)
    for (let step = 0; step < RUN_REQUESTS; step++) {
      const t = T0 + run * 30_000 + step * 1_000; // 15 runs spread over 7.5 minutes
      assert.equal(ipWait("venue", t), 0, `run ${run + 1} step ${step + 1}: per-address`);
      assert.equal(globalWait(t), 0, `run ${run + 1} step ${step + 1}: instance-wide`);
    }
  assert.ok(ipWait("venue", T0 + 9 * 60_000) > 0, "the 61st request inside the window waits");
  assert.equal(globalWait(T0 + 9 * 60_000), 0, "a second address still has instance-wide budget");
});

test("GET /api/demo cache: one read per 5 s, concurrent callers share it, a failure is not kept", async () => {
  let clock = T0, reads = 0, fail = false;
  const read = async () => {
    reads++;
    if (fail) throw new Error("rpc");
    return { n: reads };
  };
  const get = ttlCached(read, 5_000, () => clock);
  const [a, b, c] = await Promise.all([get(), get(), get()]);
  assert.equal(reads, 1, "three concurrent calls, one read");
  assert.deepEqual([a.n, b.n, c.n], [1, 1, 1]);
  clock += 4_999;
  assert.equal((await get()).n, 1, "still cached just under 5 s");
  assert.equal(reads, 1);
  clock += 1;
  assert.equal((await get()).n, 2, "read again at 5 s");
  clock += 5_000;
  fail = true;
  await assert.rejects(get(), /rpc/);
  fail = false;
  assert.equal((await get()).n, 4, "the failure was not cached; the next call reads again");
});
