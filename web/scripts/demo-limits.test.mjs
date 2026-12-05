// Unit tests for the demo routes' abuse limits (src/lib/server/demoLimits.ts). Node runs the TypeScript directly:
//   npm run test:limits
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { GLOBAL, PER_IP, globalWait, ipWait, resetLimits } from "../src/lib/server/demoLimits.ts";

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
