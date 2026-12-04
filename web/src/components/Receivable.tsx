"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { POOL_ADDRESS } from "@/lib/config";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { bpsToPercent, dateFromSec, daysUntil, percent, ratePct, shortAddr, usdc } from "@/lib/format";
import { annualised, discountTerms, economics, effectiveFeeBps, returnRate, sameAddress, type Receivable } from "@/lib/receivable";
import { saveTx } from "@/lib/txlog";
import { useMarketParams } from "@/hooks/useReceivables";
import { useTx } from "@/hooks/useTx";
import { TxStatus } from "./TxStatus";
import { Button, Eyebrow, StatusBadge } from "./ui";

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <div className="mt-1 font-medium">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export function Party({ label, address }: { label: string; address: string }) {
  const { address: me } = useConnection();
  return (
    <Stat
      label={label}
      value={
        <span className="font-mono text-sm">
          {shortAddr(address)} {sameAddress(address, me) && <span className="font-sans text-xs text-muted">{t.receivable.you}</span>}
          {sameAddress(address, POOL_ADDRESS) && <span className="font-sans text-xs text-muted">(PeshinPool)</span>}
        </span>
      }
    />
  );
}

/** "90-day term · implied 10.26% a year": shown next to every discount. */
export function termsText(r: Parameters<typeof discountTerms>[0]) {
  const { days, annual } = discountTerms(r);
  return t.receivable.terms(days, ratePct(annual));
}

/** Price, fee and investor profit for a receivable, using the fee fixed at funding or the current one. */
export function useEconomics(r: Receivable) {
  const params = useMarketParams();
  const feeBps = effectiveFeeBps(r, params.data?.feeBps ?? 0);
  const e = economics(r, feeBps);
  const rate = returnRate(e.price, e.profit);
  return { ...e, feeBps, rate, annual: annualised(rate, r.dueDate, r.fundedAt), loaded: params.isSuccess };
}

/** Compact receivable summary used in every list. */
export function ReceivableRow({
  r,
  action,
  investorView = false,
  buyerView = false,
}: {
  r: Receivable;
  action?: ReactNode;
  investorView?: boolean;
  /** Buyer's lists show who issued the invoice instead of the buyer (themselves). */
  buyerView?: boolean;
}) {
  const e = useEconomics(r);
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-semibold">{t.receivable.title(r.id.toString())}</span>
          <StatusBadge status={r.status} />
        </div>
        <Link href={`/invoice?id=${r.id}`} className="text-sm text-primary hover:underline">
          {t.receivable.details} →
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t.receivable.face} value={usdc(r.faceAmount)} />
        <Stat label={t.receivable.due} value={dateFromSec(r.dueDate)} sub={t.receivable.daysLeft(daysUntil(r.dueDate))} />
        {investorView ? (
          <>
            <Stat
              label={t.receivable.price}
              value={usdc(e.price)}
              sub={`${t.receivable.discount} ${bpsToPercent(r.discountBps)} · ${termsText(r)}`}
            />
            <Stat
              label={t.receivable.return}
              value={e.loaded ? `${usdc(e.profit)} (${percent(e.rate)})` : "…"}
              sub={e.loaded ? [e.annual !== null ? `${percent(e.annual)} ${t.receivable.annual}` : null, t.investor.fee(String(e.feeBps / 100))].filter(Boolean).join(" · ") : undefined}
            />
          </>
        ) : (
          <>
            <Stat
              label={t.receivable.discount}
              value={bpsToPercent(r.discountBps)}
              sub={`${termsText(r)} · ${t.receivable.price}: ${usdc(e.price)}`}
            />
            {buyerView ? <Party label={t.receivable.seller} address={r.seller} /> : <Party label={t.receivable.buyer} address={r.buyer} />}
          </>
        )}
      </div>
      {action && <div className="mt-4 space-y-3 border-t border-line pt-4 empty:hidden">{action}</div>}
    </div>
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
  return (
    <div>
      <Button
        variant={variant}
        disabled={busy}
        onClick={() =>
          run({
            call: { functionName: action, args: [r.id] },
            spend,
            onConfirmed: (receipt) => saveTx(r.id, actionEvent[action], receipt.transactionHash),
          })
        }
      >
        {label}
      </Button>
      <TxStatus state={state} onReset={reset} />
    </div>
  );
}
