"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { bpsToPercent, dateFromSec, daysUntil, percent, shortAddr, usdc } from "@/lib/format";
import { annualisedReturn, fundPrice, investorProfit, returnRate, sameAddress, type Receivable } from "@/lib/receivable";
import { saveTx } from "@/lib/txlog";
import { useTx } from "@/hooks/useTx";
import { TxStatus } from "./TxStatus";
import { Button, StatusBadge } from "./ui";

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="font-medium">{value}</div>
      {sub && <div className="text-xs text-muted">{sub}</div>}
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
        </span>
      }
    />
  );
}

/** Compact receivable summary used in every list. */
export function ReceivableRow({ r, action, investorView = false }: { r: Receivable; action?: ReactNode; investorView?: boolean }) {
  const annual = annualisedReturn(r);
  return (
    <div className="rounded-card border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <span className="font-semibold">{t.receivable.title(r.id.toString())}</span>
          <StatusBadge status={r.status} />
        </div>
        <Link href={`/fatura?id=${r.id}`} className="text-sm text-primary hover:underline">
          {t.receivable.details} →
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label={t.receivable.face} value={usdc(r.faceAmount)} />
        <Stat label={t.receivable.due} value={dateFromSec(r.dueDate)} sub={t.receivable.daysLeft(daysUntil(r.dueDate))} />
        {investorView ? (
          <>
            <Stat label={t.receivable.price} value={usdc(fundPrice(r))} sub={`${t.receivable.discount} ${bpsToPercent(r.discountBps)}`} />
            <Stat
              label={t.receivable.return}
              value={`${usdc(investorProfit(r))} (${percent(returnRate(r))})`}
              sub={annual !== null ? `${percent(annual)} ${t.receivable.annual}` : undefined}
            />
          </>
        ) : (
          <>
            <Stat label={t.receivable.discount} value={bpsToPercent(r.discountBps)} sub={`${t.receivable.price}: ${usdc(fundPrice(r))}`} />
            <Party label={t.receivable.buyer} address={r.buyer} />
          </>
        )}
      </div>
      {action && <div className="mt-4">{action}</div>}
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
  const spend = action === "fund" ? fundPrice(r) : action === "repay" ? r.faceAmount : undefined;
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
