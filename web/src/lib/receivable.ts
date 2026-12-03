import type { Address, Hex } from "viem";

/** Mirrors the contract's Status enum (contracts/INTERFACE.md). */
export enum Status {
  None = 0,
  Registered = 1,
  Confirmed = 2,
  Funded = 3,
  Repaid = 4,
  Defaulted = 5,
}

/** getReceivable(id), field for field. */
export type Receivable = {
  id: bigint;
  invoiceHash: Hex;
  seller: Address;
  buyer: Address;
  investor: Address;
  faceAmount: bigint;
  fundedAmount: bigint; // zero until Funded
  dueDate: bigint; // unix seconds
  fundedAt: bigint; // unix seconds, zero until Funded
  discountBps: number;
  feeBps: number; // fixed at funding, zero before
  status: Status;
};

type RawReceivable = Omit<Receivable, "id" | "status" | "discountBps" | "feeBps"> & {
  discountBps: number | bigint;
  feeBps: number | bigint;
  status: number | bigint;
};

/** Raw getReceivable() result → Receivable, or null for an unknown id (status None). */
export function parseReceivable(id: bigint, raw: RawReceivable): Receivable | null {
  const status = Number(raw.status) as Status;
  if (status === Status.None) return null;
  return { ...raw, id, discountBps: Number(raw.discountBps), feeBps: Number(raw.feeBps), status };
}

const BPS = 10_000n;

/** Contract math, floor division (INTERFACE.md "Math"). */
export function economics(r: Pick<Receivable, "faceAmount" | "discountBps">, feeBps: number) {
  const discount = (r.faceAmount * BigInt(r.discountBps)) / BPS;
  const price = r.faceAmount - discount;
  const fee = (discount * BigInt(feeBps)) / BPS;
  const toInvestor = r.faceAmount - fee;
  const profit = toInvestor - price;
  return { price, fee, toInvestor, profit };
}

/** Fee rate that applies: fixed once funded, otherwise the market's current rate. */
export const effectiveFeeBps = (r: Receivable, currentFeeBps: number) =>
  r.status >= Status.Funded ? r.feeBps : currentFeeBps;

/** Investor return on the amount paid, as a fraction (0.0278 = 2.78 %). */
export function returnRate(price: bigint, profit: bigint): number {
  return price === 0n ? 0 : Number(profit) / Number(price);
}

/** Simple (non-compounded) annualised return until the due date. Null if under a day left. */
export function annualised(rate: number, dueDate: bigint, nowSec = Math.floor(Date.now() / 1000)): number | null {
  const days = (Number(dueDate) - nowSec) / 86_400;
  return days < 1 ? null : (rate * 365) / days;
}

const now = () => Math.floor(Date.now() / 1000);

/** confirm and fund revert at or after dueDate. */
export const isPastDue = (r: Receivable) => now() >= Number(r.dueDate);

/** markDefaulted works only after dueDate + gracePeriod. */
export const canMarkDefaulted = (r: Receivable, gracePeriod: bigint) =>
  r.status === Status.Funded && now() > Number(r.dueDate + gracePeriod);

export const sameAddress = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();

/**
 * Term and implied monthly cost of the discount: discount / price, spread over the term,
 * scaled to 30 days (simple, not compounded). The term runs from funding (or from now, if
 * not funded yet) to the due date.
 */
export function discountTerms(
  r: Pick<Receivable, "faceAmount" | "discountBps" | "dueDate"> & { fundedAt?: bigint },
  nowSec = Math.floor(Date.now() / 1000),
) {
  const start = r.fundedAt && r.fundedAt > 0n ? Number(r.fundedAt) : nowSec;
  const days = Math.max(1, Math.ceil((Number(r.dueDate) - start) / 86_400));
  const discount = (r.faceAmount * BigInt(r.discountBps)) / BPS;
  const price = r.faceAmount - discount;
  const monthly = price > 0n ? (Number(discount) / Number(price)) * (30 / days) : 0;
  return { days, monthly };
}
