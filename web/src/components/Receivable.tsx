"use client";

import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { POOL_ADDRESS } from "@/lib/config";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { dateFromSec, daysUntil, ratePct, shortAddr, usdc } from "@/lib/format";
import { annualised, canMarkDefaulted, discountTerms, economics, effectiveFeeBps, isPastDue, returnRate, sameAddress, showAnnual, Status, type Receivable } from "@/lib/receivable";
import { saveTx } from "@/lib/txlog";
import { useMarketParams } from "@/hooks/useReceivables";
import { useTx } from "@/hooks/useTx";
import { TxStatus, txButton } from "./TxStatus";
import { Button, Eyebrow, Pill, Row, type PillTone } from "./ui";

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-1.5 text-[17px] font-semibold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-[14px] text-muted">{sub}</div>}
    </div>
  );
}

/** An address with "(you)" / "(PeshinPool)" when it is the connected wallet or the pool. */
export function PartyValue({ address }: { address: string }) {
  const { address: me } = useConnection();
  return (
    <span className="font-mono text-[15px]">
      {shortAddr(address)} {sameAddress(address, me) && <span className="font-sans text-[14px] text-muted">{t.receivable.you}</span>}
      {sameAddress(address, POOL_ADDRESS) && <span className="font-sans text-[14px] text-muted">(PeshinPool)</span>}
    </span>
  );
}

export function Party({ label, address }: { label: string; address: string }) {
  return <Stat label={label} value={<PartyValue address={address} />} />;
}

/** "90-day term · implied 10.26% a year": shown next to every discount. */
export function termsText(r: Parameters<typeof discountTerms>[0]) {
  const { days, annual } = discountTerms(r);
  return showAnnual(days) ? t.receivable.terms(days, ratePct(annual)) : t.receivable.term(days);
}

/** Price, fee and investor profit for a receivable, using the fee fixed at funding or the current one. */
export function useEconomics(r: Receivable) {
  const params = useMarketParams();
  const feeBps = effectiveFeeBps(r, params.data?.feeBps ?? 0);
  const e = economics(r, feeBps);
  const rate = returnRate(e.price, e.profit);
  const days = discountTerms(r).days;
  return { ...e, feeBps, rate, annual: showAnnual(days) ? annualised(rate, r.dueDate, r.fundedAt) : null, loaded: params.isSuccess };
}

/** Days before the due date from which a funded invoice shows "Due soon". */
const DUE_SOON_DAYS = 7;

/**
 * The time-aware status pill: the contract's status, plus due soon / past due · in grace / grace period over,
 * which the status alone doesn't say. `recourse`: the repayment came from the exporter (known from the event log).
 */
export function StatusPill({ r, recourse = false }: { r: Receivable; recourse?: boolean }) {
  const grace = useMarketParams().data?.gracePeriod ?? null;
  let tone: PillTone;
  let word: string;
  if (r.status === Status.Repaid) [tone, word] = ["ok", recourse ? t.pill.repaidRecourse : t.pill.byStatus[Status.Repaid]];
  else if (r.status === Status.Defaulted) [tone, word] = ["bad", t.pill.byStatus[Status.Defaulted]];
  else if (r.status === Status.Funded && grace !== null && canMarkDefaulted(r, grace)) [tone, word] = ["bad", t.pill.graceOver];
  else if (r.status === Status.Funded && isPastDue(r)) [tone, word] = ["wait", t.pill.inGrace];
  else if (r.status === Status.Funded && daysUntil(r.dueDate) < DUE_SOON_DAYS) [tone, word] = ["wait", t.pill.dueSoon];
  else if ((r.status === Status.Registered || r.status === Status.Confirmed) && isPastDue(r)) [tone, word] = ["wait", t.pill.pastDue];
  else [tone, word] = [r.status === Status.Registered ? "wait" : "prog", t.pill.byStatus[r.status]];
  return <Pill tone={tone}>{word}</Pill>;
}

/** One invoice as a list row: amount, `Invoice #N · due …` (or another line), the status pill, a chevron. */
export function InvoiceRow({ r, line }: { r: Receivable; line?: ReactNode }) {
  return (
    <Row
      href={`/invoice?id=${r.id}`}
      amount={usdc(r.faceAmount)}
      line={line ?? t.receivable.row(r.id.toString(), dateFromSec(r.dueDate))}
      pill={<StatusPill r={r} />}
    />
  );
}

const actionEvent: Record<"confirm" | "fund" | "repay" | "markDefaulted", EventName> = {
  confirm: "Confirmed",
  fund: "Funded",
  repay: "Repaid",
  markDefaulted: "Defaulted",
};

/** A guided button for one market action on one receivable (approve + action where USDC moves). */
export function ActionButton({
  r,
  action,
  label,
  variant = "primary",
}: {
  r: Receivable;
  action: "confirm" | "fund" | "repay" | "markDefaulted";
  label: string;
  variant?: "primary" | "secondary";
}) {
  const { state, run, reset, busy } = useTx();
  // fund approves exactly quote(id).price; repay approves faceAmount (INTERFACE.md)
  const spend = action === "fund" ? ("quote" as const) : action === "repay" ? r.faceAmount : undefined;
  const b = txButton(state, label);
  return (
    <div>
      <Button
        variant={busy ? b.variant : variant}
        size="lg"
        disabled={busy}
        onClick={() =>
          run({
            call: { functionName: action, args: [r.id] },
            spend,
            onConfirmed: (receipt) => saveTx(r.id, actionEvent[action], receipt.transactionHash),
          })
        }
      >
        {b.content}
      </Button>
      <TxStatus state={state} onReset={reset} label={label} />
    </div>
  );
}
