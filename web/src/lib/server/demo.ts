import "server-only";

import {
  BaseError,
  ContractFunctionRevertedError,
  NonceTooLowError,
  createPublicClient,
  createWalletClient,
  decodeErrorResult,
  encodeFunctionData,
  encodePacked,
  fallback,
  http,
  keccak256,
  parseEventLogs,
  parseUnits,
  type Address,
  type Hash,
  type Hex,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { erc20Abi, marketAbi } from "@/lib/abi";
import { poolAbi } from "@/lib/poolAbi.generated";
import { CHAIN, MARKET_ADDRESS, POOL_ADDRESS, rpcList, USDC_ADDRESS, USDC_DECIMALS } from "@/lib/config";
import { parseReceivable, sameAddress, Status } from "@/lib/receivable";
import { globalWait, ipWait } from "./demoLimits";
import { ttlCached } from "./ttlCache";

/*
 * Server-side stand-ins for the buyer firm and the funder, so a judge with one wallet can play the
 * seller and still see the whole flow on-chain. Simulated roles, labelled as such in the UI.
 *
 * Keys come from DEMO_BUYER_KEY and DEMO_FUNDER_KEY (server-only env, never NEXT_PUBLIC, never
 * committed). They must be fresh Fuji-only test wallets, not the deployer or the contract owner.
 *
 * What a request can make these wallets do is fixed here: the client sends only the step (from the
 * path) and the receivable id. Every rule is re-checked against the chain before signing.
 */

export const DEMO_STEPS = ["confirm", "fund", "repay"] as const;
export type DemoStep = (typeof DEMO_STEPS)[number];

/** Error codes; the UI turns them into sentences (i18n `demo.errors`). */
export type DemoErrorCode =
  | "not-configured"
  | "not-deployed"
  | "bad-request"
  | "forbidden-origin"
  | "rate-limited"
  | "not-found"
  | "not-demo-buyer"
  | "over-cap"
  | "wrong-status"
  | "past-due"
  | "self-funding"
  | "funder-not-allowed"
  | "low-gas"
  | "low-usdc"
  | "would-revert"
  | "approve-failed"
  | "busy"
  | "pool-not-depositor"
  | "pool-demo-full"
  | "pool-nothing-to-withdraw"
  | "rpc";

export class DemoError extends Error {
  constructor(
    public code: DemoErrorCode,
    public httpStatus = 400,
    public extra: Record<string, string> = {},
  ) {
    super(code);
  }
}

/** Face-amount cap for receivables the demo wallets will touch. 20 USDC unless DEMO_MAX_FACE_USDC says otherwise. */
const DEFAULT_CAP_USDC = "20";

/** Allowance the demo wallets give the market: 50 × the cap (1,000 test USDC by default). */
const demoAllowance = (cap: bigint) => cap * 50n;

/** Gas units reserved per request (approve ≈ 50k + fund/repay ≈ 120k, with margin). */
const GAS_UNITS = 400_000n;

function readKey(name: "DEMO_BUYER_KEY" | "DEMO_FUNDER_KEY" | "DEMO_SELLER_KEY"): PrivateKeyAccount | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const hex = (raw.startsWith("0x") ? raw : `0x${raw}`) as `0x${string}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) return null;
  try {
    return privateKeyToAccount(hex);
  } catch {
    return null;
  }
}

function readCap(): bigint {
  const raw = process.env.DEMO_MAX_FACE_USDC?.trim() || DEFAULT_CAP_USDC;
  try {
    const v = parseUnits(raw as `${number}`, USDC_DECIMALS);
    return v > 0n ? v : parseUnits(DEFAULT_CAP_USDC, USDC_DECIMALS);
  } catch {
    return parseUnits(DEFAULT_CAP_USDC, USDC_DECIMALS);
  }
}

/** Reads the env on every call (never at module load), so a missing key is a clear state, not a crash. */
export function demoConfig() {
  const buyer = readKey("DEMO_BUYER_KEY");
  const funder = readKey("DEMO_FUNDER_KEY");
  const distinct = !!buyer && !!funder && !sameAddress(buyer.address, funder.address);
  // "Watch a live run" also needs a seller wallet, different from the other two (the owner is refused at run time).
  const seller = readKey("DEMO_SELLER_KEY");
  const sellerOk = !!seller && !sameAddress(seller.address, buyer?.address) && !sameAddress(seller.address, funder?.address);
  return { buyer, funder, seller: sellerOk ? seller : null, ok: distinct && !!MARKET_ADDRESS, distinct, cap: readCap() };
}

/** Server reads and sends: FUJI_RPC_URL (default: the public endpoint), then FUJI_RPC_FALLBACK_URL ("none" = off). */
const transport = fallback(rpcList(process.env.FUJI_RPC_URL, process.env.FUJI_RPC_FALLBACK_URL).map((u) => http(u)));
export const publicClient = createPublicClient({ chain: CHAIN, transport });

/** Public facts about the demo wallets, for the UI to show an honest state before anyone clicks. */
export async function demoStatus() {
  const cfg = demoConfig();
  const base = {
    configured: cfg.ok,
    buyer: cfg.buyer?.address ?? null,
    funder: cfg.funder?.address ?? null,
    capUsdc: cfg.cap.toString(),
    seller: cfg.seller?.address ?? null,
  };
  if (!cfg.ok || !cfg.buyer || !cfg.funder || !MARKET_ADDRESS) return { ...base, wallets: null };

  const [buyerUsdc, funderUsdc, funderAllowed, buyerGas, funderGas, gasPrice, sellerGas] = await Promise.all([
    publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [cfg.buyer.address] }),
    publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [cfg.funder.address] }),
    publicClient.readContract({ address: MARKET_ADDRESS, abi: marketAbi, functionName: "isFunderAllowed", args: [cfg.funder.address] }),
    publicClient.getBalance({ address: cfg.buyer.address }),
    publicClient.getBalance({ address: cfg.funder.address }),
    publicClient.getGasPrice(),
    cfg.seller ? publicClient.getBalance({ address: cfg.seller.address }) : Promise.resolve(0n),
  ]);
  const minGas = GAS_UNITS * gasPrice;
  return {
    ...base,
    wallets: {
      buyerUsdc: buyerUsdc.toString(),
      funderUsdc: funderUsdc.toString(),
      funderAllowed,
      buyerGasOk: buyerGas >= minGas,
      funderGasOk: funderGas >= minGas,
      sellerGasOk: !!cfg.seller && sellerGas >= minGas,
    },
  };
}

/** demoStatus kept for 5 s, so polling pages and repeated GET /api/demo calls cost one set of chain reads. */
export const demoStatusCached = ttlCached(demoStatus, 5_000);

/* ---------- abuse limits (best effort: in memory, per server instance; see demoLimits.ts) ---------- */

/** Throws rate-limited with retryAfter (seconds) when this IP is over its budget. Call before any chain read. */
export function rateLimit(ip: string) {
  const wait = ipWait(ip);
  if (wait) throw new DemoError("rate-limited", 429, { retryAfter: String(wait) });
}

/** Throws rate-limited when the whole instance is over its budget. Call just before a demo wallet signs. */
function sendBudget() {
  const wait = globalWait();
  if (wait) throw new DemoError("rate-limited", 429, { retryAfter: String(wait) });
}

/* ---------- sending: one transaction at a time per wallet, explicit nonces, retry on nonce errors ---------- */

/*
 * What this guarantees, and what it doesn't:
 * - Within one server instance, sends from a demo wallet run strictly one after another (a promise queue per
 *   wallet), each with an explicit nonce: the pending nonce from the chain, or the last nonce this instance
 *   used + 1 if that is higher and recent (public RPC nodes behind a load balancer can lag).
 * - Across instances (Vercel may run several), nothing is shared. Two instances can pick the same nonce; the
 *   chain then rejects one ("nonce too low", "already known", "replacement transaction underpriced") and that
 *   request re-reads the receivable, re-simulates and resends with a fresh nonce, up to 3 times. A same-nonce
 *   transaction with a higher fee could instead replace the other one in the mempool; the other visitor's
 *   page then sees the receipt of the replacement and the receivable's real status. A strict guarantee would
 *   need a shared lock (e.g. a KV store), which we don't have.
 */

const MAX_QUEUE = 6; // requests waiting per wallet before we answer "busy"
const queues = new Map<string, { tail: Promise<unknown>; waiting: number }>();

function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const q = queues.get(key) ?? { tail: Promise.resolve(), waiting: 0 };
  if (q.waiting >= MAX_QUEUE) throw new DemoError("busy", 503, { retryAfter: "10" });
  q.waiting++;
  const next = q.tail.catch(() => undefined).then(fn);
  q.tail = next.catch(() => undefined).finally(() => q.waiting--);
  queues.set(key, q);
  return next;
}

const lastNonce = new Map<string, { nonce: number; at: number }>();
const NONCE_FRESH_MS = 30_000;

async function nextNonce(address: Address) {
  const pending = await publicClient.getTransactionCount({ address, blockTag: "pending" });
  const last = lastNonce.get(address);
  return last && Date.now() - last.at < NONCE_FRESH_MS && last.nonce + 1 > pending ? last.nonce + 1 : pending;
}

const NONCE_RE = /nonce too low|nonce has already been used|replacement transaction underpriced|nonce.*too low/i;
const KNOWN_RE = /already known|known transaction/i;
const errText = (err: unknown) => (err instanceof BaseError ? `${err.shortMessage} ${err.details ?? ""} ${err.message}` : String(err));
export function isNonceError(err: unknown): boolean {
  if (err instanceof BaseError && err.walk((e) => e instanceof NonceTooLowError)) return true;
  return NONCE_RE.test(errText(err));
}

type Wallet = ReturnType<typeof createWalletClient<typeof transport, typeof CHAIN, PrivateKeyAccount>>;

/**
 * Signs locally and sends the raw transaction, returning its hash. If a node answers "already known" (the same
 * signed transaction reached the mempool earlier, e.g. through the fallback RPC after a timeout), that is a
 * success: we know the hash because we signed it. So a lost response never turns into a second transaction.
 */
async function signAndSend(wallet: Wallet, tx: { to: Address; data: Hex; nonce: number }): Promise<Hash> {
  let prepared;
  try {
    prepared = await wallet.prepareTransactionRequest({ ...tx, account: wallet.account, chain: CHAIN });
  } catch (err) {
    // Gas estimation reverted: the state changed after our simulation (e.g. another request did this step).
    if (revertName(err) || /execution reverted/i.test(errText(err))) throw revertError(err);
    throw err;
  }
  const serializedTransaction = await wallet.signTransaction(prepared as never);
  const hash = keccak256(serializedTransaction);
  try {
    await wallet.sendRawTransaction({ serializedTransaction });
  } catch (err) {
    if (!KNOWN_RE.test(errText(err))) throw err;
  }
  return hash;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Sends with an explicit nonce; on a nonce error, runs `build` again (it re-reads and re-simulates) and resends. */
async function sendWithNonce(address: Address, build: (nonce: number) => Promise<Hash | null>): Promise<Hash | null> {
  for (let attempt = 1; ; attempt++) {
    const nonce = await nextNonce(address);
    try {
      const hash = await build(nonce);
      if (hash) lastNonce.set(address, { nonce, at: Date.now() });
      return hash;
    } catch (err) {
      if (!isNonceError(err) || attempt >= 3) throw err;
      lastNonce.delete(address);
      console.warn("demo: nonce clash, retrying", attempt, address);
      await sleep(700 * attempt);
    }
  }
}

/** The contract's custom error name, from a simulation error or from a raw "custom error 0x…: …" node message. */
function revertName(err: unknown): string | null {
  if (!(err instanceof BaseError)) return null;
  const revert = err.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
  if (revert?.data?.errorName) return revert.data.errorName;
  const m = /custom error (0x[0-9a-fA-F]{8}):?\s*([0-9a-fA-F]*)/.exec(errText(err));
  if (!m) return null;
  try {
    return decodeErrorResult({ abi: marketAbi, data: `${m[1]}${m[2]}` as Hex }).errorName;
  } catch {
    return null;
  }
}

/** A revert on a step: InvalidStatus means someone else already moved the receivable on. */
function revertError(err: unknown): DemoError {
  const name = revertName(err);
  return name === "InvalidStatus" ? new DemoError("wrong-status", 409) : new DemoError("would-revert", 409, { error: name ?? "" });
}

/**
 * Runs one simulated step from the matching demo wallet: confirm and repay as the buyer, fund as the
 * funder. Approves exactly the USDC needed (waiting for that receipt), simulates, then sends.
 * Returns once the action is sent; the browser waits for its receipt like any other transaction.
 */
export async function runDemoStep(step: DemoStep, id: bigint): Promise<{ hash: Hash; approveHash?: Hash; from: Address; spend: string }> {
  const cfg = demoConfig();
  if (!MARKET_ADDRESS) throw new DemoError("not-deployed", 503);
  if (!cfg.ok || !cfg.buyer || !cfg.funder) throw new DemoError("not-configured", 503);
  const market = MARKET_ADDRESS;

  const raw = await publicClient.readContract({ address: market, abi: marketAbi, functionName: "getReceivable", args: [id] });
  const r = parseReceivable(id, raw);
  if (!r) throw new DemoError("not-found", 404);

  // The demo wallets only ever act on receivables addressed to the demo buyer, up to the cap.
  if (!sameAddress(r.buyer, cfg.buyer.address)) throw new DemoError("not-demo-buyer", 403);
  if (r.faceAmount > cfg.cap) throw new DemoError("over-cap", 403, { cap: cfg.cap.toString() });

  const pastDue = Math.floor(Date.now() / 1000) >= Number(r.dueDate);
  const wantStatus: Record<DemoStep, Status[]> = {
    confirm: [Status.Registered],
    fund: [Status.Confirmed],
    repay: [Status.Funded, Status.Defaulted],
  };
  if (!wantStatus[step].includes(r.status)) throw new DemoError("wrong-status", 409, { status: String(r.status) });
  if ((step === "confirm" || step === "fund") && pastDue) throw new DemoError("past-due", 409);

  const account = step === "fund" ? cfg.funder : cfg.buyer;
  if (step === "fund") {
    if (sameAddress(r.seller, account.address)) throw new DemoError("self-funding", 409);
    const allowed = await publicClient.readContract({ address: market, abi: marketAbi, functionName: "isFunderAllowed", args: [account.address] });
    if (!allowed) throw new DemoError("funder-not-allowed", 503, { funder: account.address });
  }

  // USDC the market will pull: the funding price for fund, the face amount for repay.
  let spend = 0n;
  if (step === "fund") spend = (await publicClient.readContract({ address: market, abi: marketAbi, functionName: "quote", args: [id] }))[0];
  if (step === "repay") spend = r.faceAmount;

  const [gas, gasPrice, usdcBal] = await Promise.all([
    publicClient.getBalance({ address: account.address }),
    publicClient.getGasPrice(),
    spend > 0n
      ? publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [account.address] })
      : Promise.resolve(0n),
  ]);
  const role = step === "fund" ? "funder" : "buyer";
  if (gas < GAS_UNITS * gasPrice) throw new DemoError("low-gas", 503, { role, address: account.address });
  if (usdcBal < spend) throw new DemoError("low-usdc", 503, { role, address: account.address, need: spend.toString(), have: usdcBal.toString() });

  sendBudget(); // every check above passed: this request will make a demo wallet sign
  const wallet = createWalletClient({ account, chain: CHAIN, transport });

  return serial(account.address, async () => {
    let approveHash: Hash | undefined;
    if (spend > 0n) {
      // A fixed, generous allowance instead of the exact amount: concurrent requests (even on other server
      // instances) then all approve the same value, so one visitor's approve can't shrink another's.
      const target = spend > demoAllowance(cfg.cap) ? spend : demoAllowance(cfg.cap);
      const h = await sendWithNonce(account.address, async (nonce) => {
        const allowance = await publicClient.readContract({
          address: USDC_ADDRESS,
          abi: erc20Abi,
          functionName: "allowance",
          args: [account.address, market],
        });
        if (allowance >= spend) return null;
        const data = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [market, target] });
        return signAndSend(wallet, { to: USDC_ADDRESS, data, nonce });
      });
      if (h) {
        approveHash = h;
        const rcpt = await publicClient.waitForTransactionReceipt({ hash: h, timeout: 30_000 });
        if (rcpt.status !== "success") throw new DemoError("approve-failed", 502, { hash: h });
      }
    }

    const hash = await sendWithNonce(account.address, async (nonce) => {
      // Re-read every attempt: another request may have done this step in the meantime.
      const now = parseReceivable(id, await publicClient.readContract({ address: market, abi: marketAbi, functionName: "getReceivable", args: [id] }));
      if (!now || !wantStatus[step].includes(now.status)) throw new DemoError("wrong-status", 409, { status: String(now?.status ?? 0) });
      try {
        await publicClient.simulateContract({ account, address: market, abi: marketAbi, functionName: step, args: [id] });
      } catch (err) {
        throw revertError(err);
      }
      return signAndSend(wallet, { to: market, data: encodeFunctionData({ abi: marketAbi, functionName: step, args: [id] }), nonce });
    });
    return { hash: hash!, approveHash, from: account.address, spend: spend.toString() };
  });
}

/* ---------- "Watch a live run": the demo seller registers; the existing steps do the rest ---------- */

/** Face amount of a live-run receivable: small, so every run costs the demo wallets little test USDC. */
export const LIVE_FACE = parseUnits("5", USDC_DECIMALS);
const LIVE_DISCOUNT_BPS = 250;
const LIVE_TERM_DAYS = 90;

/**
 * Registers a receivable from DEMO_SELLER_KEY to the demo buyer and returns its id. The browser then calls the
 * confirm, fund and repay steps for that id, one by one, like the one-wallet path.
 */
export async function runLiveRegister(): Promise<{ hash: Hash; id: string; from: Address }> {
  const cfg = demoConfig();
  if (!MARKET_ADDRESS) throw new DemoError("not-deployed", 503);
  if (!cfg.ok || !cfg.buyer || !cfg.seller) throw new DemoError("not-configured", 503);
  const market = MARKET_ADDRESS;
  const seller = cfg.seller;
  // Never with the contract owner's key, even if someone sets it by mistake.
  const owner = await publicClient.readContract({ address: market, abi: marketAbi, functionName: "owner" });
  if (sameAddress(owner, seller.address)) throw new DemoError("not-configured", 503);
  const [gas, gasPrice] = await Promise.all([publicClient.getBalance({ address: seller.address }), publicClient.getGasPrice()]);
  if (gas < GAS_UNITS * gasPrice) throw new DemoError("low-gas", 503, { role: "seller", address: seller.address });

  sendBudget();
  const wallet = createWalletClient({ account: seller, chain: CHAIN, transport });
  // End of the day (Istanbul, UTC+3) LIVE_TERM_DAYS from now, the same rule as the seller form, so the
  // detail page shows a whole 90-day term rather than 89 days and some hours.
  const day = 86_400, tz = 3 * 3600;
  const due = BigInt(Math.floor((Date.now() / 1000 + tz) / day) * day + LIVE_TERM_DAYS * day + day - 1 - tz);
  const invoiceHash = keccak256(encodePacked(["address", "string"], [seller.address, `LIVE-RUN-${Date.now()}`]));
  const args = [invoiceHash, cfg.buyer.address, LIVE_FACE, due, LIVE_DISCOUNT_BPS] as const;

  return serial(seller.address, async () => {
    const hash = await sendWithNonce(seller.address, async (nonce) => {
      try {
        await publicClient.simulateContract({ account: seller, address: market, abi: marketAbi, functionName: "register", args });
      } catch (err) {
        throw revertError(err);
      }
      return signAndSend(wallet, { to: market, data: encodeFunctionData({ abi: marketAbi, functionName: "register", args }), nonce });
    });
    const rcpt = await publicClient.waitForTransactionReceipt({ hash: hash!, timeout: 30_000 });
    if (rcpt.status !== "success") throw new DemoError("would-revert", 409);
    const ev = parseEventLogs({ abi: marketAbi, logs: rcpt.logs, eventName: "Registered" })[0];
    if (!ev) throw new DemoError("rpc", 502);
    return { hash: hash!, id: (ev.args as { id: bigint }).id.toString(), from: seller.address };
  });
}

/* ---------- Pool: the demo participating institution deposits and withdraws a little, so a judge sees it work ---------- */

/*
 * DEMO_FUNDER_KEY's wallet is also the pool's allowlisted demo participating institution (it made the recorded
 * 500 USDC deposit on 4 Dec 2026). These two steps let anyone, with or without a wallet, have it put a small
 * fixed amount into PeshinPool and take it back out, as real transactions.
 *
 * Bounds, so the steps can't drain the pool or the wallet:
 * - Each deposit is POOL_DEMO_AMOUNT. Deposits stop once the wallet holds POOL_DEMO_MAX_EXTRA worth of shares
 *   above POOL_DEMO_BASELINE_SHARES (the recorded deposit's shares).
 * - A withdrawal only redeems shares above that baseline (at most POOL_DEMO_AMOUNT's worth), so the recorded
 *   position and the pool's history stay as they are.
 * - Nothing here can fund an invoice: fundInvoice is the underwriter's, and that key is not on this server.
 */

export const POOL_DEMO_STEPS = ["pool-deposit", "pool-withdraw"] as const;
export type PoolDemoStep = (typeof POOL_DEMO_STEPS)[number];

export const POOL_DEMO_AMOUNT = parseUnits("5", USDC_DECIMALS);
const POOL_DEMO_MAX_EXTRA = parseUnits("50", USDC_DECIMALS);
/** Shares from the recorded 500 USDC deposit (12 decimals). The demo never redeems below this. */
export const POOL_DEMO_BASELINE_SHARES = 500n * 10n ** 12n;

/** The demo wallet's pool facts: allowlisted?, shares above the baseline and what they are worth. */
export async function poolDemoStatus() {
  const cfg = demoConfig();
  if (!POOL_ADDRESS || !cfg.funder) return null;
  const pool = POOL_ADDRESS;
  const who = cfg.funder.address;
  const [isDepositor, shares] = await Promise.all([
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "isDepositor", args: [who] }),
    publicClient.readContract({ address: pool, abi: poolAbi, functionName: "balanceOf", args: [who] }),
  ]);
  const extraShares = shares > POOL_DEMO_BASELINE_SHARES ? shares - POOL_DEMO_BASELINE_SHARES : 0n;
  const extraAssets = extraShares > 0n
    ? await publicClient.readContract({ address: pool, abi: poolAbi, functionName: "convertToAssets", args: [extraShares] })
    : 0n;
  return { address: who, isDepositor, extraShares, extraAssets };
}

export async function runPoolDemoStep(step: PoolDemoStep): Promise<{ hash: Hash; approveHash?: Hash; from: Address; amount: string }> {
  const cfg = demoConfig();
  if (!POOL_ADDRESS) throw new DemoError("not-deployed", 503);
  if (!cfg.funder) throw new DemoError("not-configured", 503);
  const pool = POOL_ADDRESS;
  const account = cfg.funder;

  const st = await poolDemoStatus();
  if (!st) throw new DemoError("not-configured", 503);
  if (!st.isDepositor) throw new DemoError("pool-not-depositor", 503, { address: account.address });

  const [gas, gasPrice] = await Promise.all([publicClient.getBalance({ address: account.address }), publicClient.getGasPrice()]);
  if (gas < GAS_UNITS * gasPrice) throw new DemoError("low-gas", 503, { role: "funder", address: account.address });

  if (step === "pool-deposit") {
    if (st.extraAssets + POOL_DEMO_AMOUNT > POOL_DEMO_MAX_EXTRA) throw new DemoError("pool-demo-full", 409);
    const bal = await publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [account.address] });
    if (bal < POOL_DEMO_AMOUNT)
      throw new DemoError("low-usdc", 503, { role: "funder", address: account.address, need: POOL_DEMO_AMOUNT.toString(), have: bal.toString() });
  } else if (st.extraShares === 0n) {
    throw new DemoError("pool-nothing-to-withdraw", 409);
  }

  const wallet = createWalletClient({ account, chain: CHAIN, transport });

  return serial(account.address, async () => {
    let approveHash: Hash | undefined;
    if (step === "pool-deposit") {
      const target = demoAllowance(cfg.cap);
      const h = await sendWithNonce(account.address, async (nonce) => {
        const allowance = await publicClient.readContract({
          address: USDC_ADDRESS,
          abi: erc20Abi,
          functionName: "allowance",
          args: [account.address, pool],
        });
        if (allowance >= POOL_DEMO_AMOUNT) return null;
        const data = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [pool, target] });
        return signAndSend(wallet, { to: USDC_ADDRESS, data, nonce });
      });
      if (h) {
        approveHash = h;
        const rcpt = await publicClient.waitForTransactionReceipt({ hash: h, timeout: 30_000 });
        if (rcpt.status !== "success") throw new DemoError("approve-failed", 502, { hash: h });
      }
    }

    let amount = POOL_DEMO_AMOUNT;
    const hash = await sendWithNonce(account.address, async (nonce) => {
      // Re-read every attempt: another request may have deposited or withdrawn in the meantime.
      const now = await poolDemoStatus();
      if (!now) throw new DemoError("not-configured", 503);
      let data: Hex;
      if (step === "pool-deposit") {
        if (now.extraAssets + POOL_DEMO_AMOUNT > POOL_DEMO_MAX_EXTRA) throw new DemoError("pool-demo-full", 409);
        const args = [POOL_DEMO_AMOUNT, account.address] as const;
        try {
          await publicClient.simulateContract({ account, address: pool, abi: poolAbi, functionName: "deposit", args });
        } catch (err) {
          throw revertError(err);
        }
        data = encodeFunctionData({ abi: poolAbi, functionName: "deposit", args });
      } else {
        if (now.extraShares === 0n) throw new DemoError("pool-nothing-to-withdraw", 409);
        // At most POOL_DEMO_AMOUNT's worth, only from the shares above the baseline, and within idle cash.
        const [forAmount, maxRedeem] = await Promise.all([
          publicClient.readContract({ address: pool, abi: poolAbi, functionName: "previewWithdraw", args: [POOL_DEMO_AMOUNT] }),
          publicClient.readContract({ address: pool, abi: poolAbi, functionName: "maxRedeem", args: [account.address] }),
        ]);
        let sharesOut = now.extraShares < forAmount ? now.extraShares : forAmount;
        if (sharesOut > maxRedeem) sharesOut = maxRedeem;
        if (sharesOut === 0n) throw new DemoError("pool-nothing-to-withdraw", 409);
        amount = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: "previewRedeem", args: [sharesOut] });
        const args = [sharesOut, account.address, account.address] as const;
        try {
          await publicClient.simulateContract({ account, address: pool, abi: poolAbi, functionName: "redeem", args });
        } catch (err) {
          throw revertError(err);
        }
        data = encodeFunctionData({ abi: poolAbi, functionName: "redeem", args });
      }
      return signAndSend(wallet, { to: pool, data, nonce });
    });
    return { hash: hash!, approveHash, from: account.address, amount: amount.toString() };
  });
}
