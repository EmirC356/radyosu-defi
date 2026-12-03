import "server-only";

import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  parseUnits,
  type Address,
  type Hash,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { erc20Abi, marketAbi } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS, USDC_ADDRESS, USDC_DECIMALS } from "@/lib/config";
import { parseReceivable, sameAddress, Status } from "@/lib/receivable";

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

/** Face-amount cap for receivables the demo wallets will touch. 100 USDC unless DEMO_MAX_FACE_USDC says otherwise. */
const DEFAULT_CAP_USDC = "100";

/** Gas units reserved per request (approve ≈ 50k + fund/repay ≈ 120k, with margin). */
const GAS_UNITS = 400_000n;

function readKey(name: "DEMO_BUYER_KEY" | "DEMO_FUNDER_KEY"): PrivateKeyAccount | null {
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
  return { buyer, funder, ok: distinct && !!MARKET_ADDRESS, distinct, cap: readCap() };
}

const transport = http(process.env.FUJI_RPC_URL?.trim() || undefined);
export const publicClient = createPublicClient({ chain: CHAIN, transport });

/** Public facts about the demo wallets, for the UI to show an honest state before anyone clicks. */
export async function demoStatus() {
  const cfg = demoConfig();
  const base = {
    configured: cfg.ok,
    buyer: cfg.buyer?.address ?? null,
    funder: cfg.funder?.address ?? null,
    capUsdc: cfg.cap.toString(),
  };
  if (!cfg.ok || !cfg.buyer || !cfg.funder || !MARKET_ADDRESS) return { ...base, wallets: null };

  const [buyerUsdc, funderUsdc, funderAllowed, buyerGas, funderGas, gasPrice] = await Promise.all([
    publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [cfg.buyer.address] }),
    publicClient.readContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [cfg.funder.address] }),
    publicClient.readContract({ address: MARKET_ADDRESS, abi: marketAbi, functionName: "isFunderAllowed", args: [cfg.funder.address] }),
    publicClient.getBalance({ address: cfg.buyer.address }),
    publicClient.getBalance({ address: cfg.funder.address }),
    publicClient.getGasPrice(),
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
    },
  };
}

/* ---------- abuse limits (best effort: in memory, per server instance) ---------- */

const PER_IP = { max: 10, windowMs: 10 * 60_000 };
const GLOBAL = { max: 60, windowMs: 60 * 60_000 };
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

/** Throws rate-limited with retryAfter (seconds) when the IP or the whole instance is over its budget. */
export function rateLimit(ip: string) {
  const now = Date.now();
  if (hits.size > 5_000) hits.clear(); // keep memory bounded
  const wait = allow(`ip:${ip}`, PER_IP, now) || allow("global", GLOBAL, now);
  if (wait) throw new DemoError("rate-limited", 429, { retryAfter: String(wait) });
}

/* ---------- one transaction at a time per wallet, so nonces don't collide ---------- */

const queues = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(fn);
  queues.set(key, next);
  return next;
}

function revertName(err: unknown): string | null {
  if (!(err instanceof BaseError)) return null;
  const revert = err.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
  return revert?.data?.errorName ?? null;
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

  const wallet = createWalletClient({ account, chain: CHAIN, transport });

  return serial(account.address, async () => {
    let approveHash: Hash | undefined;
    if (spend > 0n) {
      const allowance = await publicClient.readContract({
        address: USDC_ADDRESS,
        abi: erc20Abi,
        functionName: "allowance",
        args: [account.address, market],
      });
      if (allowance < spend) {
        approveHash = await wallet.writeContract({ address: USDC_ADDRESS, abi: erc20Abi, functionName: "approve", args: [market, spend] });
        const rcpt = await publicClient.waitForTransactionReceipt({ hash: approveHash, timeout: 30_000 });
        if (rcpt.status !== "success") throw new DemoError("approve-failed", 502, { hash: approveHash });
      }
    }

    let request;
    try {
      ({ request } = await publicClient.simulateContract({ account, address: market, abi: marketAbi, functionName: step, args: [id] }));
    } catch (err) {
      throw new DemoError("would-revert", 409, { error: revertName(err) ?? "" });
    }
    const hash = await wallet.writeContract(request);
    return { hash, approveHash, from: account.address, spend: spend.toString() };
  });
}
