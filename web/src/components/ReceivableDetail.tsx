"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { MARKET_ADDRESS, txUrl } from "@/lib/config";
import { fetchSteps } from "@/lib/events";
import { bpsToPercent, dateFromSec, daysUntil, percent, usdc } from "@/lib/format";
import { annualisedReturn, fundPrice, investorProfit, isPastDue, returnRate, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { loadTx } from "@/lib/txlog";
import { useReceivable } from "@/hooks/useReceivables";
import { ActionButton, Party, Stat } from "./Receivable";
import { Card, H1, H2, Notice, SimulatedBadge, StatusBadge } from "./ui";
import { Gate, useOnFuji } from "./Wallet";

function parseId(raw: string | null): bigint | null {
  return raw && /^\d+$/.test(raw) ? BigInt(raw) : null;
}

const reachedAt: Record<EventName, (s: Status) => boolean> = {
  Registered: (s) => s >= Status.Registered,
  Confirmed: (s) => s >= Status.Confirmed,
  Funded: (s) => s >= Status.Funded,
  Repaid: (s) => s === Status.Repaid,
  Defaulted: (s) => s === Status.Defaulted,
};

function Timeline({ r }: { r: Receivable }) {
  const steps: EventName[] = ["Registered", "Confirmed", "Funded", r.status === Status.Defaulted ? "Defaulted" : "Repaid"];
  const logs = useQuery({
    queryKey: ["steps", MARKET_ADDRESS, r.id.toString(), r.status],
    queryFn: () => fetchSteps(r.id),
    retry: 1,
  });
  // Hashes this browser sent (localStorage, so read on the client only)
  const localQ = useQuery({
    queryKey: ["localtx", MARKET_ADDRESS, r.id.toString(), r.status],
    queryFn: (): Partial<Record<EventName, string>> =>
      Object.fromEntries(steps.map((s) => [s, loadTx(r.id, s)]).filter(([, h]) => h)),
  });
  const local = localQ.data ?? {};

  return (
    <ol className="space-y-3">
      {steps.map((step) => {
        const done = reachedAt[step](r.status);
        const fromLogs = logs.data?.[step];
        const hash = fromLogs?.hash ?? local[step];
        const bad = step === "Defaulted";
        return (
          <li key={step} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                done ? (bad ? "bg-danger text-white" : "bg-success text-white") : "border border-line bg-surface"
              }`}
            >
              {done ? (bad ? "!" : "✓") : ""}
            </span>
            <div className="text-sm">
              <div className={done ? "font-medium" : "text-muted"}>{t.receivable.steps[step]}</div>
              {done && (
                <div className="text-xs text-muted">
                  {fromLogs?.timestamp ? `${new Date(fromLogs.timestamp * 1000).toLocaleString(t.locale)} · ` : ""}
                  {hash ? (
                    <a className="text-primary underline" href={txUrl(hash)} target="_blank" rel="noreferrer">
                      {t.receivable.viewTx}
                    </a>
                  ) : logs.isPending ? (
                    t.common.loading
                  ) : (
                    t.receivable.txUnknown
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Actions({ r }: { r: Receivable }) {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  if (!onFuji) return null;
  const isBuyer = sameAddress(r.buyer, address);
  if (r.status === Status.Registered && isBuyer) return <ActionButton r={r} action="confirm" label={t.buyer.confirm} />;
  if (r.status === Status.Confirmed) return <ActionButton r={r} action="fund" label={t.investor.fund(usdc(fundPrice(r)))} />;
  if (r.status === Status.Funded)
    return (
      <div className="flex flex-wrap gap-6">
        {isBuyer && <ActionButton r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />}
        {isPastDue(r) && <ActionButton r={r} action="markDefaulted" label={t.receivable.markDefaulted} variant="secondary" />}
      </div>
    );
  return null;
}

function Detail() {
  const id = parseId(useSearchParams().get("id"));
  const q = useReceivable(id);

  if (id === null || q.data === null) return <Notice>{t.receivable.notFound}</Notice>;
  if (q.isPending) return <p className="text-sm text-muted">{t.common.loading}</p>;
  if (q.isError) return <Notice tone="danger">{t.common.error}</Notice>;
  const r = q.data!;
  const annual = annualisedReturn(r);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <H1>{t.receivable.title(r.id.toString())}</H1>
        <StatusBadge status={r.status} />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Card className="space-y-5 md:col-span-2">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Stat label={t.receivable.face} value={usdc(r.faceAmount)} />
            <Stat label={t.receivable.price} value={usdc(fundPrice(r))} sub={`${t.receivable.discount} ${bpsToPercent(r.discountBps)}`} />
            <Stat label={t.receivable.due} value={dateFromSec(r.dueDate)} sub={t.receivable.daysLeft(daysUntil(r.dueDate))} />
            <Stat
              label={t.receivable.profit}
              value={`${usdc(investorProfit(r))} (${percent(returnRate(r))})`}
              sub={annual !== null ? `${percent(annual)} ${t.receivable.annual}` : undefined}
            />
            <Party label={t.receivable.seller} address={r.seller} />
            <Party label={t.receivable.buyer} address={r.buyer} />
            {r.status >= Status.Funded && <Party label={t.receivable.investor} address={r.investor} />}
          </div>
          <Stat label={t.receivable.hash} value={<span className="break-all font-mono text-xs">{r.invoiceHash}</span>} />
          <Actions r={r} />
          <div className="space-y-2">
            <SimulatedBadge note={t.simulated.invoice} />
            <SimulatedBadge note={t.simulated.buyer} />
          </div>
        </Card>
        <Card>
          <H2>{t.receivable.timeline}</H2>
          <div className="mt-4">
            <Timeline r={r} />
          </div>
        </Card>
      </div>
    </>
  );
}

export function ReceivableDetail() {
  return (
    <Gate needsWallet={false}>
      <Link href="/" className="text-sm text-primary hover:underline" onClick={(e) => { if (history.length > 1) { e.preventDefault(); history.back(); } }}>
        ← {t.receivable.back}
      </Link>
      <Detail />
    </Gate>
  );
}
