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
import { canMarkDefaulted, isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { loadTx } from "@/lib/txlog";
import { useIsFunder, useMarketParams, useReceivable } from "@/hooks/useReceivables";
import { ActionButton, Party, Stat, termsText, useEconomics } from "./Receivable";
import { Card, H1, H2, Notice, SimulatedBadge, StatusBadge } from "./ui";
import { Gate, useOnFuji } from "./Wallet";
import { RecourseAction, SellerCheck } from "./screens";
import { DemoAction, useIsDemoReceivable } from "./Demo";
import { useDemoStatus } from "@/hooks/useDemo";
import { shortAddr } from "@/lib/format";

function parseId(raw: string | null): bigint | null {
  return raw && /^\d+$/.test(raw) ? BigInt(raw) : null;
}

const fmtDateTime = (sec: number) => new Date(sec * 1000).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" });

function Timeline({ r }: { r: Receivable }) {
  const logs = useQuery({
    queryKey: ["steps", MARKET_ADDRESS, r.id.toString(), r.status],
    queryFn: () => fetchSteps(r.id),
    retry: 1,
    // The indexer trails the chain by a few seconds: poll until every step the status implies has its log.
    refetchInterval: (q) => {
      const d = q.state.data;
      if (!d) return false;
      const expected = (["Registered", "Confirmed", "Funded", "Repaid"] as const).filter(
        (s, i) => r.status >= i + 1 && (s !== "Repaid" || r.status === Status.Repaid),
      );
      return expected.every((s) => d[s]) || q.state.dataUpdateCount > 20 ? false : 4000;
    },
  });
  // Hashes this browser sent (localStorage, so read on the client only)
  const local = useQuery({
    queryKey: ["localtx", MARKET_ADDRESS, r.id.toString(), r.status],
    queryFn: (): Partial<Record<EventName, string>> =>
      Object.fromEntries((["Registered", "Confirmed", "Funded", "Defaulted", "Repaid"] as const).map((s) => [s, loadTx(r.id, s)]).filter(([, h]) => h)),
  }).data ?? {};
  const demo = useDemoStatus().data;

  // A late repayment goes Defaulted → Repaid, so Defaulted shows whenever it happened.
  const defaulted = r.status === Status.Defaulted || !!logs.data?.Defaulted || !!local.Defaulted;
  const steps: EventName[] = ["Registered", "Confirmed", "Funded", ...(defaulted ? (["Defaulted"] as const) : []), "Repaid"];
  const reached: Record<EventName, boolean> = {
    Registered: r.status >= Status.Registered,
    Confirmed: r.status >= Status.Confirmed,
    Funded: r.status >= Status.Funded,
    Defaulted: defaulted,
    Repaid: r.status === Status.Repaid,
  };

  return (
    <ol className="space-y-3">
      {steps.map((step) => {
        const done = reached[step];
        const fromLogs = logs.data?.[step];
        const hash = fromLogs?.hash ?? local[step];
        const bad = step === "Defaulted";
        // Who acted: from the decoded event (Repaid: args.payer), else from the struct where that is certain.
        // Repaid without a log is only surely the buyer before the due date (seller recourse needs a default).
        const actor =
          fromLogs?.actor ??
          (step === "Confirmed"
            ? r.buyer
            : step === "Funded" && done
              ? r.investor
              : step === "Repaid" && done && !defaulted && !isPastDue(r)
                ? r.buyer
                : null);
        const simulated =
          done && !!demo?.configured && (step === "Confirmed" || step === "Funded" || step === "Repaid") &&
          (sameAddress(actor, demo.buyer) || sameAddress(actor, demo.funder));
        return (
          <li key={step} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs ${
                done ? (bad ? "bg-danger text-primary-fg" : "bg-success text-primary-fg") : "border border-line bg-surface"
              }`}
            >
              {done ? (bad ? "!" : "✓") : ""}
            </span>
            <div className="text-sm">
              <div className={done ? "font-medium" : "text-muted"}>
                {step === "Repaid" && sameAddress(fromLogs?.actor, r.seller) ? t.receivable.steps.RepaidRecourse : t.receivable.steps[step]}
                {simulated && (
                  <span className="ml-2 rounded-full bg-sim px-2 py-0.5 text-xs font-semibold text-primary-fg" title={t.simulated.demoStep}>
                    {t.demo.tag}
                  </span>
                )}
              </div>
              {done && step === "Repaid" && fromLogs?.actor && (
                <div className="text-xs text-muted">
                  {t.receivable.paidBy}: <span className="font-mono">{shortAddr(fromLogs.actor)}</span> (
                  {sameAddress(fromLogs.actor, r.seller) ? t.receivable.seller : t.receivable.buyer})
                </div>
              )}
              {done && (
                <div className="text-xs text-muted">
                  {fromLogs?.timestamp ? `${fmtDateTime(fromLogs.timestamp)} · ` : ""}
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

/** The actions the connected account can take on this receivable right now, per the contract's rules. */
function Actions({ r }: { r: Receivable }) {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const params = useMarketParams();
  const { price } = useEconomics(r);
  const funder = useIsFunder(address);
  const isDemo = useIsDemoReceivable(r);
  // The simulated counterparties need no wallet at all; the user's own actions need Fuji.
  if (!onFuji) return <DemoAction r={r} />;

  const isBuyer = sameAddress(r.buyer, address);
  const isSeller = sameAddress(r.seller, address);
  const grace = params.data?.gracePeriod ?? null;
  const buttons = [];

  if (r.status === Status.Registered && isBuyer && !isPastDue(r))
    buttons.push(
      <div key="c" className="space-y-3">
        <SellerCheck r={r} />
        <ActionButton r={r} action="confirm" label={t.buyer.confirm} />
      </div>,
    );
  const canFund = r.status === Status.Confirmed && !isPastDue(r) && !isBuyer && !isSeller;
  if (canFund && funder.data === true)
    buttons.push(<ActionButton key="f" r={r} action="fund" label={t.investor.fund(usdc(price))} />);
  if (r.status === Status.Defaulted && isSeller) buttons.push(<RecourseAction key="rc" r={r} />);
  if ((r.status === Status.Funded || r.status === Status.Defaulted) && isBuyer)
    buttons.push(<ActionButton key="r" r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />);
  if (grace !== null && canMarkDefaulted(r, grace))
    buttons.push(<ActionButton key="d" r={r} action="markDefaulted" label={t.receivable.markDefaulted} variant="secondary" />);

  const notes = [];
  if (canFund && funder.data === false) notes.push(t.investor.notApproved);
  if ((r.status === Status.Registered || r.status === Status.Confirmed) && isPastDue(r)) notes.push(t.buyer.pastDue);
  if (r.status === Status.Funded && grace !== null && !canMarkDefaulted(r, grace))
    notes.push(t.receivable.graceInfo(fmtDateTime(Number(r.dueDate + grace))));
  if (!isDemo && !buttons.length && r.status < Status.Repaid && !(r.status === Status.Funded && !isBuyer))
    notes.push(t.receivable.switchAccount);

  return (
    <div className="space-y-2">
      <DemoAction r={r} />
      {buttons.length > 0 && <div className="flex flex-wrap gap-6">{buttons}</div>}
      {notes.map((n) => (
        <p key={n} className="text-sm text-muted">
          {n}
        </p>
      ))}
    </div>
  );
}

function Detail() {
  const id = parseId(useSearchParams().get("id"));
  const q = useReceivable(id);
  if (id === null || q.data === null) return <Notice>{t.receivable.notFound}</Notice>;
  if (q.isPending) return <p className="text-sm text-muted">{t.common.loading}</p>;
  if (q.isError)
    return (
      <Notice tone="danger">
        {t.common.error} <span className="font-mono text-xs">{(q.error as Error).message.split("\n")[0]}</span>
      </Notice>
    );
  return <DetailBody r={q.data!} />;
}

function DetailBody({ r }: { r: Receivable }) {
  const e = useEconomics(r);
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
            <Stat
              label={t.receivable.price}
              value={usdc(r.status >= Status.Funded ? r.fundedAmount : e.price)}
              sub={`${t.receivable.discount} ${bpsToPercent(r.discountBps)} · ${termsText(r)}`}
            />
            <Stat label={t.receivable.due} value={dateFromSec(r.dueDate)} sub={t.receivable.daysLeft(daysUntil(r.dueDate))} />
            <Stat
              label={t.receivable.profit}
              value={e.loaded ? `${usdc(e.profit)} (${percent(e.rate)})` : "…"}
              sub={e.loaded && e.annual !== null ? `${percent(e.annual)} ${t.receivable.annual}` : undefined}
            />
            <Stat label={t.receivable.fee} value={e.loaded ? usdc(e.fee) : "…"} sub={e.loaded ? t.investor.fee(String(e.feeBps / 100)) : undefined} />
            <Party label={t.receivable.seller} address={r.seller} />
            <Party label={t.receivable.buyer} address={r.buyer} />
            {r.status >= Status.Funded && <Party label={t.receivable.investor} address={r.investor} />}
          </div>
          <Stat label={t.receivable.hash} value={<span className="break-all font-mono text-xs">{r.invoiceHash}</span>} />
          <Actions r={r} />
          <div className="space-y-2">
            <SimulatedBadge note={t.simulated.invoice} />
            <SimulatedBadge note={t.simulated.buyer} />
            <SimulatedBadge note={t.simulated.usdc} />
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
      <Link
        href="/"
        className="text-sm text-primary hover:underline"
        onClick={(e) => {
          if (history.length > 1) {
            e.preventDefault();
            history.back();
          }
        }}
      >
        ← {t.receivable.back}
      </Link>
      <Detail />
    </Gate>
  );
}
