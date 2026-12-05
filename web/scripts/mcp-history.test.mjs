// Unit tests for get_receivable's history (src/lib/mcp/history.ts): chain order and sender roles. Node runs the
// TypeScript directly: npm run test:mcp
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildHistory, chainOrder, THIRD_PARTY_DEFAULT } from "../src/lib/mcp/history.ts";

const SELLER = "0x1111111111111111111111111111111111111111";
const BUYER = "0x2222222222222222222222222222222222222222";
const POOL = "0x3333333333333333333333333333333333333333";
const UNDERWRITER = "0x4444444444444444444444444444444444444444";
const WALLET = "0x5555555555555555555555555555555555555555";
const STRANGER = "0x6666666666666666666666666666666666666666";
const EXPLORER = "https://explorer.example";

const step = (blockNumber, logIndex, actor, hash = `0x${blockNumber}${logIndex}`) => ({ hash, timestamp: 1_800_000_000 + blockNumber, actor, blockNumber, logIndex });
const parties = (over = {}) => ({ seller: SELLER, buyer: BUYER, funder: POOL, pool: POOL, underwriterAt: { Funded: UNDERWRITER, Defaulted: UNDERWRITER }, ...over });

// Shaped like receivable 6 on Fuji: pool-funded, marked defaulted by an unrelated address, then repaid by the buyer.
// The object lists Repaid before Defaulted on purpose: the order must come from the chain, not from the keys.
const defaultedThenRepaid = {
  Registered: step(100, 0, SELLER),
  Confirmed: step(103, 0, BUYER),
  Funded: step(105, 3, POOL),
  Repaid: step(205, 0, BUYER),
  Defaulted: step(200, 2, STRANGER),
};

test("defaulted then repaid: steps in chain order, default before repayment", () => {
  const h = buildHistory(defaultedThenRepaid, parties({ fundedTxFrom: UNDERWRITER }), EXPLORER);
  assert.deepEqual(h.map((s) => s.step), ["registered", "confirmed", "funded", "defaulted", "repaid"]);
  assert.deepEqual(h.map((s) => s.block_number), [100, 103, 105, 200, 205]);
});

test("defaulted then repaid: roles for each step", () => {
  const h = buildHistory(defaultedThenRepaid, parties({ fundedTxFrom: UNDERWRITER }), EXPLORER);
  const by = Object.fromEntries(h.map((s) => [s.step, s]));
  assert.equal(by.registered.sender_role, "seller");
  assert.equal(by.confirmed.sender_role, "buyer");
  assert.equal(by.funded.sender_role, "pool");
  assert.equal(by.funded.tx_from, UNDERWRITER);
  assert.equal(by.funded.tx_from_role, "underwriter");
  assert.equal(by.defaulted.sender_role, THIRD_PARTY_DEFAULT);
  assert.equal(by.repaid.sender_role, "buyer");
  assert.equal(by.repaid.paid_by, "buyer");
  assert.equal(by.repaid.tx_url, `${EXPLORER}/tx/${defaultedThenRepaid.Repaid.hash}`);
});

test("same block: log index decides", () => {
  const steps = { Defaulted: step(300, 1, STRANGER), Repaid: step(300, 0, BUYER) };
  assert.deepEqual(chainOrder(steps), ["Repaid", "Defaulted"]);
  assert.deepEqual(chainOrder({ Defaulted: step(300, 0, STRANGER), Repaid: step(300, 4, BUYER) }), ["Defaulted", "Repaid"]);
});

test("log index 0 sorts before 1 (the explorer writes 0 as a bare 0x, read as 0)", () => {
  assert.deepEqual(chainOrder({ Funded: step(9, 1, POOL), Confirmed: step(9, 0, BUYER) }), ["Confirmed", "Funded"]);
});

test("missing block numbers sort last, then by lifecycle", () => {
  const unknown = (actor) => ({ hash: "0x0", timestamp: null, actor, blockNumber: null, logIndex: null });
  assert.deepEqual(chainOrder({ Repaid: unknown(BUYER), Registered: step(1, 0, SELLER), Defaulted: unknown(STRANGER) }), ["Registered", "Repaid", "Defaulted"]);
});

test("recourse: the seller repays after a default", () => {
  const h = buildHistory({ Defaulted: step(10, 0, STRANGER), Repaid: step(11, 0, SELLER) }, parties(), EXPLORER);
  assert.equal(h[1].sender_role, "seller (recourse)");
  assert.equal(h[1].paid_by, "seller (recourse)");
});

test("default marked by a party gets that party's role, not third party", () => {
  const role = (actor, over) => buildHistory({ Defaulted: step(10, 0, actor) }, parties(over), EXPLORER)[0].sender_role;
  assert.equal(role(SELLER), "seller");
  assert.equal(role(BUYER), "buyer");
  assert.equal(role(UNDERWRITER), "underwriter");
  assert.equal(role(WALLET, { funder: WALLET }), "funder (wallet)");
  assert.equal(role(STRANGER), THIRD_PARTY_DEFAULT);
});

test("wallet-funded: the pool and its underwriter are unrelated, so a default by either is a third party", () => {
  const role = (actor) => buildHistory({ Defaulted: step(10, 0, actor) }, parties({ funder: WALLET }), EXPLORER)[0].sender_role;
  assert.equal(role(UNDERWRITER), THIRD_PARTY_DEFAULT);
  assert.equal(role(POOL), THIRD_PARTY_DEFAULT);
  assert.equal(role(WALLET), "funder (wallet)");
});

test("the underwriter at the step's block counts, not today's", () => {
  const OLD = UNDERWRITER;
  const NEW = "0x7777777777777777777777777777777777777777";
  // Funded and defaulted while OLD was the underwriter; the pool has NEW today (receivable 6's case on Fuji).
  const h = buildHistory(
    { Funded: step(5, 0, POOL), Defaulted: step(9, 0, OLD) },
    parties({ underwriterAt: { Funded: OLD, Defaulted: OLD }, fundedTxFrom: OLD }),
    EXPLORER,
  );
  assert.equal(h[0].tx_from_role, "underwriter");
  assert.equal(h[1].sender_role, "underwriter");
  // If the underwriter had changed before the default, OLD would be a third party by then.
  const later = buildHistory({ Defaulted: step(9, 0, OLD) }, parties({ underwriterAt: { Defaulted: NEW } }), EXPLORER);
  assert.equal(later[0].sender_role, THIRD_PARTY_DEFAULT);
});

test("underwriter not read (unknown block): no role rather than a guess", () => {
  const h = buildHistory({ Defaulted: step(9, 0, STRANGER) }, parties({ underwriterAt: {} }), EXPLORER);
  assert.equal(h[0].sender_role, null);
  // a sender that is a party still gets its role
  assert.equal(buildHistory({ Defaulted: step(9, 0, BUYER) }, parties({ underwriterAt: {} }), EXPLORER)[0].sender_role, "buyer");
  // no pool at all, or a wallet-funded receivable: the underwriter doesn't matter, so an unrelated sender is a third party
  assert.equal(buildHistory({ Defaulted: step(9, 0, STRANGER) }, parties({ pool: null, funder: WALLET, underwriterAt: { Defaulted: null } }), EXPLORER)[0].sender_role, THIRD_PARTY_DEFAULT);
  assert.equal(buildHistory({ Defaulted: step(9, 0, STRANGER) }, parties({ funder: WALLET, underwriterAt: {} }), EXPLORER)[0].sender_role, THIRD_PARTY_DEFAULT);
});

test("wallet-funded: funder (wallet), no tx_from", () => {
  const h = buildHistory({ Funded: step(5, 0, WALLET) }, parties({ funder: WALLET, fundedTxFrom: null }), EXPLORER);
  assert.equal(h[0].sender_role, "funder (wallet)");
  assert.equal(h[0].tx_from, undefined);
});

test("unknown sender: role null, never invented", () => {
  const h = buildHistory({ Defaulted: { ...step(5, 0, null) } }, parties(), EXPLORER);
  assert.equal(h[0].sender, null);
  assert.equal(h[0].sender_role, null);
});
