import type { Address, Hex } from "viem";

/** Mirrors the contract's enum (assumption A6 in abi.ts). */
export enum Status {
  None = 0,
  Registered = 1,
  Confirmed = 2,
  Funded = 3,
  Repaid = 4,
  Defaulted = 5,
}

export type Receivable = {
  id: bigint;
  seller: Address;
  buyer: Address;
  investor: Address;
  invoiceHash: Hex;
  faceAmount: bigint;
  dueDate: bigint; // unix seconds
  discountBps: number;
  status: Status;
};

const BPS = 10_000n;

/** Raw getReceivable() result → Receivable. Accepts the struct as an object or a positional array. */
export function parseReceivable(id: bigint, raw: unknown): Receivable | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string | number, unknown>;
  const pick = (name: string, index: number) => (name in r ? r[name] : r[index]);
  const status = Number(pick("status", 7));
  if (!status) return null; // None: the id is not used
  return {
    id,
    seller: pick("seller", 0) as Address,
    buyer: pick("buyer", 1) as Address,
    investor: pick("investor", 2) as Address,
    invoiceHash: pick("invoiceHash", 3) as Hex,
    faceAmount: BigInt(pick("faceAmount", 4) as bigint),
    dueDate: BigInt(pick("dueDate", 5) as bigint),
    discountBps: Number(pick("discountBps", 6)),
    status: status as Status,
  };
}

/** What the investor pays and the seller receives (assumption A4: floor division). */
export function fundPrice(r: Pick<Receivable, "faceAmount" | "discountBps">): bigint {
  return (r.faceAmount * (BPS - BigInt(r.discountBps))) / BPS;
}

/** Investor's profit at repayment. */
export function investorProfit(r: Pick<Receivable, "faceAmount" | "discountBps">): bigint {
  return r.faceAmount - fundPrice(r);
}

/** Return on the amount paid, as a fraction (0.0526 = 5.26 %). */
export function returnRate(r: Pick<Receivable, "faceAmount" | "discountBps">): number {
  const price = fundPrice(r);
  if (price === 0n) return 0;
  return Number(investorProfit(r)) / Number(price);
}

/** Simple (non-compounded) annualised return, from now until the due date. Null if already due. */
export function annualisedReturn(r: Receivable, nowSec = Math.floor(Date.now() / 1000)): number | null {
  const days = (Number(r.dueDate) - nowSec) / 86_400;
  if (days < 1) return null;
  return (returnRate(r) * 365) / days;
}

export const isPastDue = (r: Receivable, nowSec = Math.floor(Date.now() / 1000)) => Number(r.dueDate) < nowSec;

export const sameAddress = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.toLowerCase() === b.toLowerCase();
