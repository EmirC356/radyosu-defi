// Unit tests for the MCP portfolio arithmetic (src/lib/mcp/stats.ts). Node runs the TypeScript directly:
//   npm run test:mcp
import assert from "node:assert/strict";
import { test } from "node:test";
import { portfolioStats, topBuyers, weightedAverage } from "../src/lib/mcp/stats.ts";

const USDC = 1_000_000n;
const row = (id, faceUsdc, days, bps, buyer, country = "DE", sector = "Textiles and apparel", status = "Confirmed") => ({
  id,
  face: BigInt(faceUsdc) * USDC,
  remainingDays: days,
  discountBps: bps,
  buyer,
  buyerCountry: country,
  sectorName: sector,
  status,
});

test("weighted average: weights are face amounts", () => {
  // (10 × 30 + 30 × 90) / 40 = 3000 / 40 = 75
  assert.equal(weightedAverage([{ weight: 10n, value: 30 }, { weight: 30n, value: 90 }]), 75);
});

test("weighted average of nothing is 0, not NaN", () => {
  assert.equal(weightedAverage([]), 0);
  assert.equal(weightedAverage([{ weight: 0n, value: 42 }]), 0);
});

test("empty set: zeros and empty: true", () => {
  const s = portfolioStats([]);
  assert.equal(s.empty, true);
  assert.equal(s.count, 0);
  assert.equal(s.totalFace, 0n);
  assert.equal(s.weightedAverageRemainingDays, 0);
  assert.equal(s.weightedAverageDiscountBps, 0);
  assert.deepEqual(s.byCountry, []);
  assert.deepEqual(s.topBuyers, []);
  assert.ok(!JSON.stringify(s, (_k, v) => (typeof v === "bigint" ? v.toString() : v)).includes("NaN"));
});

test("a single row: its own values, share 1", () => {
  const s = portfolioStats([row(7, 20, 45, 250, "0xAAA")]);
  assert.equal(s.empty, false);
  assert.equal(s.count, 1);
  assert.equal(s.totalFace, 20n * USDC);
  assert.equal(s.weightedAverageRemainingDays, 45);
  assert.equal(s.weightedAverageDiscountBps, 250);
  assert.deepEqual(s.byCountry, [{ key: "DE", count: 1, face: 20n * USDC, share: 1 }]);
  assert.deepEqual(s.topBuyers, [{ buyer: "0xaaa", count: 1, face: 20n * USDC, share: 1, cumulativeShare: 1 }]);
});

test("top five: largest by face, cumulative share, only five", () => {
  const rows = [
    row(1, 50, 30, 100, "0x1"),
    row(2, 10, 30, 100, "0x2"),
    row(3, 10, 30, 100, "0x3"),
    row(4, 20, 30, 100, "0x4"),
    row(5, 5, 30, 100, "0x5"),
    row(6, 5, 30, 100, "0x6"),
    row(7, 25, 30, 100, "0x1"), // same buyer as #1: 75 in all
  ];
  // total 125: 0x1 75 (0.6), 0x4 20 (0.16), 0x2 10, 0x3 10 (0.08 each), then 0x5 / 0x6 tie at 5: 0x5 wins by address
  const t = topBuyers(rows, 125n * USDC);
  assert.deepEqual(
    t.map((b) => [b.buyer, Number(b.face / USDC), b.share, b.cumulativeShare]),
    [
      ["0x1", 75, 0.6, 0.6],
      ["0x4", 20, 0.16, 0.76],
      ["0x2", 10, 0.08, 0.84],
      ["0x3", 10, 0.08, 0.92],
      ["0x5", 5, 0.04, 0.96],
    ],
  );
  assert.equal(t[0].count, 2);
});

test("ties on face are ordered by address, the same every time, whatever the input order", () => {
  const a = [row(1, 10, 30, 100, "0xB"), row(2, 10, 30, 100, "0xa"), row(3, 10, 30, 100, "0xC")];
  const first = topBuyers(a, 30n * USDC).map((b) => b.buyer);
  const second = topBuyers([...a].reverse(), 30n * USDC).map((b) => b.buyer);
  assert.deepEqual(first, ["0xa", "0xb", "0xc"]);
  assert.deepEqual(second, first);
});

test("buyers are grouped case-insensitively (checksummed and lowercase addresses are one buyer)", () => {
  const t = topBuyers([row(1, 10, 30, 100, "0xAbC"), row(2, 10, 30, 100, "0xabc")], 20n * USDC);
  assert.equal(t.length, 1);
  assert.equal(t[0].count, 2);
});

test("by country and by status: counts, faces and shares of the total", () => {
  const s = portfolioStats([
    row(1, 30, 60, 300, "0x1", "DE", "Machinery", "Confirmed"),
    row(2, 10, 20, 100, "0x2", "FR", "Machinery", "Registered"),
    row(3, 10, 40, 200, "0x3", "DE", "Furniture", "Confirmed"),
  ]);
  // weighted days: (30×60 + 10×20 + 10×40) / 50 = 2400 / 50 = 48; weighted bps: (9000 + 1000 + 2000) / 50 = 240
  assert.equal(s.weightedAverageRemainingDays, 48);
  assert.equal(s.weightedAverageDiscountBps, 240);
  assert.deepEqual(
    s.byCountry.map((b) => [b.key, b.count, b.share]),
    [
      ["DE", 2, 0.8],
      ["FR", 1, 0.2],
    ],
  );
  assert.deepEqual(
    s.byStatus.map((b) => [b.key, b.count, b.share]),
    [
      ["Confirmed", 2, 0.8],
      ["Registered", 1, 0.2],
    ],
  );
  assert.deepEqual(
    s.bySector.map((b) => [b.key, b.count]),
    [
      ["Machinery", 2],
      ["Furniture", 1],
    ],
  );
});
