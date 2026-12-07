"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { addressUrl, LISTINGS_ADDRESS, MARKET_ADDRESS, txUrl } from "@/lib/config";
import { fetchSteps } from "@/lib/events";
import { bpsToPercent, dateFromSec, duration, percent, ratePct, shortAddr, timeUntil, usdc } from "@/lib/format";
import { canMarkDefaulted, discountTerms, isPastDue, sameAddress, showAnnual, Status, type Receivable } from "@/lib/receivable";
import { loadTx } from "@/lib/txlog";
import { useIsFunder, useMarketParams, useReceivable } from "@/hooks/useReceivables";
import { useDemoStatus } from "@/hooks/useDemo";
import { ActionButton, PartyValue, StatusPill, useEconomics } from "./Receivable";
import { BigAmount, Card, DetailsBox, Dl, Eyebrow, H2, Icon, Notice, Skel } from "./ui";
import { ListingControls } from "./ListingControls";
import { SimLine, SimMark } from "./Mocks";
import { Cell, Col, Split } from "./Page";
import { Gate, useOnFuji } from "./Wallet";
import { RecourseAction, SellerCheck } from "./screens";
import { DemoAction, useIsDemoReceivable } from "./Demo";

function parseId(raw: string | null): bigint | null {
  return raw && /^\d+$/.test(raw) ? BigInt(raw) : null;
}

const fmtDateTime = (sec: number) => new Date(sec * 1000).toLocaleString(t.locale, { dateStyle: "medium", timeStyle: "short" });

/** The receivable's event logs (one query, shared by the timeline, the summary pill and the pool's rows). */
export function useSteps(r: Receivable) {
  return useQuery({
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
}

function Timeline({ r }: { r: Receivable }) {
  const logs = useSteps(r);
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
  const current = steps.find((s) => !reached[s]);

  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => {
        const done = reached[step];
        const last = i === steps.length - 1;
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
          <li key={step} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                  done
                    ? bad
                      ? "bg-danger text-primary-fg"
                      : "bg-ink text-primary-fg"
                    : step === current
                      ? "pulse-ring border-2 border-ink"
                      : "border-2 border-dashed border-future"
                }`}
              >
                {done && <Icon name={bad ? "alert" : "check"} size={16} strokeWidth={bad ? 2.6 : 3} />}
              </span>
              {!last && <span className={`my-1 w-[3px] flex-1 rounded-full ${done ? "bg-ink/70" : "bg-line"}`} />}
            </div>
            <div className={`min-w-0 flex-1 ${last ? "" : "pb-6"}`}>
              <p className={`text-[17px] font-semibold sm:text-[18px] ${done ? (bad ? "text-danger" : "") : "text-muted"}`}>
                {step === "Repaid" && sameAddress(fromLogs?.actor, r.seller) ? t.receivable.steps.RepaidRecourse : t.receivable.steps[step]}
              </p>
              {simulated && (
                <p className="mt-1.5 flex items-center gap-2 text-[14px] text-muted" title={t.simulated.demoStep}>
                  <SimMark k="buyerPlayed" />
                  {t.simulated.label}
                </p>
              )}
              {done && step === "Repaid" && fromLogs?.actor && (
                <p className="mt-1 text-[15px] text-muted">
                  {t.receivable.paidBy}: <span className="font-mono">{shortAddr(fromLogs.actor)}</span> (
                  {sameAddress(fromLogs.actor, r.seller) ? t.receivable.seller : t.receivable.buyer})
                </p>
              )}
              {done && (
                <p className="mt-1 text-[15px] text-muted">
                  {fromLogs?.timestamp ? `${fmtDateTime(fromLogs.timestamp)} · ` : ""}
                  {hash ? (
                    <a className="link" href={txUrl(hash)} target="_blank" rel="noreferrer">
                      {t.receivable.viewTx} ↗
                    </a>
                  ) : logs.isPending ? (
                    t.common.loading
                  ) : (
                    t.receivable.txUnknown
                  )}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Whose turn it is and what happens next, from the status and the clock. Null when nothing is left to do. */
function nextOf(r: Receivable, grace: bigint | null): { role: string; text: string } | null {
  const R = t.receivable.roles;
  if (r.status === Status.Registered && !isPastDue(r)) return { role: R.buyer, text: t.receivable.next.confirm };
  if (r.status === Status.Confirmed && !isPastDue(r)) return { role: R.funder, text: t.receivable.next.fund };
  if (r.status === Status.Funded && grace !== null && canMarkDefaulted(r, grace)) return { role: R.anyone, text: t.receivable.next.markDefaulted };
  if (r.status === Status.Funded) return { role: R.buyer, text: t.receivable.next.repay };
  if (r.status === Status.Defaulted) return { role: R.exporter, text: t.receivable.next.recourse };
  return null;
}

/** The next-step card: whose turn it is, one sentence, then the action the connected account can take right now. */
function NextStep({ r }: { r: Receivable }) {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const params = useMarketParams();
  const { price } = useEconomics(r);
  const funder = useIsFunder(address);
  const isDemo = useIsDemoReceivable(r);
  const grace = params.data?.gracePeriod ?? null;
  const next = nextOf(r, grace);
  const logs = useSteps(r);
  const recourse = r.status === Status.Repaid && sameAddress(logs.data?.Repaid?.actor, r.seller);

  if (r.status === Status.Repaid)
    return (
      <Notice tone="success" title={t.pill.byStatus[Status.Repaid]}>
        {recourse ? t.liveRun.doneRecourse : t.liveRun.done(r.id.toString())}
      </Notice>
    );

  const isBuyer = sameAddress(r.buyer, address);
  const isSeller = sameAddress(r.seller, address);
  const buttons: ReactNode[] = [];
  if (onFuji) {
    if (r.status === Status.Registered && isBuyer && !isPastDue(r))
      buttons.push(
        <div key="c" className="space-y-4">
          <SellerCheck r={r} />
          <ActionButton r={r} action="confirm" label={t.buyer.confirm} />
        </div>,
      );
    const canFund = r.status === Status.Confirmed && !isPastDue(r) && !isBuyer && !isSeller;
    if (canFund && funder.data === true) buttons.push(<ActionButton key="f" r={r} action="fund" label={t.investor.fund(usdc(price))} />);
    if (r.status === Status.Defaulted && isSeller) buttons.push(<RecourseAction key="rc" r={r} />);
    if ((r.status === Status.Funded || r.status === Status.Defaulted) && isBuyer)
      buttons.push(<ActionButton key="r" r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />);
    if (grace !== null && canMarkDefaulted(r, grace)) buttons.push(<ActionButton key="d" r={r} action="markDefaulted" label={t.receivable.markDefaulted} />);
  }

  const notes: string[] = [];
  if (onFuji && r.status === Status.Confirmed && !isPastDue(r) && !isBuyer && !isSeller && funder.data === false) notes.push(t.investor.notApproved);
  if ((r.status === Status.Registered || r.status === Status.Confirmed) && isPastDue(r)) notes.push(t.buyer.pastDue);
  if (r.status === Status.Funded && grace !== null && !canMarkDefaulted(r, grace)) notes.push(t.receivable.graceInfo(fmtDateTime(Number(r.dueDate + grace))));

  // Connected on Fuji, but this step is another role's (a funder waiting for the buyer's payment is expected, not a wrong role).
  const wrongRole = onFuji && !buttons.length && !!next && !(r.status === Status.Funded && sameAddress(r.investor, address));

  return (
    <Card tone={wrongRole ? "default" : "plum"} className="flex flex-col gap-4">
      {next && <Eyebrow>{t.receivable.nextStep(next.role)}</Eyebrow>}
      {wrongRole ? (
        <>
          <h2 className="text-[22px] font-semibold sm:text-[24px]">{t.receivable.wrongRole(next!.role.toLowerCase())}</h2>
          <p className="text-[17px] leading-relaxed text-ink-2">{isDemo ? t.receivable.wrongRoleBody : t.receivable.switchAccount}</p>
          <DemoAction r={r} variant="secondary" />
        </>
      ) : (
        <>
          {next && <p className="text-[18px] leading-relaxed sm:text-[19px]">{next.text}</p>}
          {buttons.length > 0 && <div className="flex flex-col gap-5">{buttons}</div>}
          {/* The simulated counterparties need no wallet at all; with the user's own action it is the alternative. */}
          <DemoAction r={r} variant={buttons.length ? "secondary" : "primary"} />
          {isDemo && !onFuji && <p className="text-[15px] leading-relaxed text-muted">{t.demo.signHint}</p>}
        </>
      )}
      {notes.map((n) => (
        <p key={n} className="text-[16px] leading-relaxed text-muted">
          {n}
        </p>
      ))}
    </Card>
  );
}

function Detail() {
  const id = parseId(useSearchParams().get("id"));
  const q = useReceivable(id);
  if (id === null || q.data === null) return <Notice title={t.common.notFoundTitle}>{t.receivable.notFound}</Notice>;
  if (q.isPending) return <p className="text-[16px] text-muted">{t.common.loading}</p>;
  if (q.isError)
    return (
      <Notice tone="danger" title={t.tx.errorTitle}>
        {t.common.error} <span className="font-mono text-[13px]">{(q.error as Error).message.split("\n")[0]}</span>
      </Notice>
    );
  return <DetailBody r={q.data!} />;
}

function DetailBody({ r }: { r: Receivable }) {
  const e = useEconomics(r);
  const logs = useSteps(r);
  const params = useMarketParams().data;
  const recourse = r.status === Status.Repaid && sameAddress(logs.data?.Repaid?.actor, r.seller);
  const terms = discountTerms(r);
  const funded = r.status >= Status.Funded;
  return (
    <>
      <Split>
        <Col>
          <Cell order={1}>
      <Card className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[30px] font-[650] tracking-[-0.03em] sm:text-[34px]">{t.receivable.title(r.id.toString())}</h1>
          <StatusPill r={r} recourse={recourse} />
        </div>
        <div>
          <p className="mb-1.5 text-[16px] text-ink-2">{t.receivable.face}</p>
          <BigAmount value={usdc(r.faceAmount).replace(/ \S+$/, "")} />
        </div>
        <Dl
          items={[
            {
              label: t.receivable.exporterReceives,
              value: usdc(funded ? r.fundedAmount : e.price),
              sub: t.receivable.off(bpsToPercent(r.discountBps)),
            },
            {
              label: t.receivable.due,
              value: dateFromSec(r.dueDate),
              // A closed invoice gets no countdown (Naz v2 #12).
              sub: r.status === Status.Repaid || r.status === Status.Defaulted ? undefined : t.receivable.timeLeft(timeUntil(r.dueDate)),
            },
            {
              label: t.receivable.costToExporter,
              value: showAnnual(terms.days) ? t.receivable.aYear(`${ratePct(terms.annual)}%`) : t.receivable.flat(bpsToPercent(r.discountBps)),
              sub: showAnnual(terms.days) ? t.receivable.term(terms.days) : t.receivable.termNoAnnual(terms.days),
            },
            {
              label: t.receivable.profit,
              value: e.loaded ? `${usdc(e.profit)}${e.annual !== null ? ` · ${t.receivable.aYear(percent(e.annual))}` : ""}` : <Skel ch={12} />,
              sub: e.loaded ? t.receivable.feeSub(usdc(e.fee), String(e.feeBps / 100)) : undefined,
            },
          ]}
        />
      </Card>
          </Cell>
          <Cell order={3}>
            <NextStep r={r} />
          </Cell>
        </Col>
        <Col>
          <Cell order={2}>
      <Card>
        <H2 className="mb-6">{t.receivable.timeline}</H2>
        <Timeline r={r} />
      </Card>
          </Cell>
          <Cell order={4}>{LISTINGS_ADDRESS && <ListingControls r={r} />}</Cell>
          <Cell order={5}>
        <DetailsBox summary={t.receivable.parties}>
          <Dl
            items={[
              { label: t.receivable.seller, value: <PartyValue address={r.seller} /> },
              { label: t.receivable.buyer, value: <PartyValue address={r.buyer} /> },
              ...(funded ? [{ label: t.receivable.investor, value: <PartyValue address={r.investor} /> }] : []),
              { label: t.receivable.hash, value: <span className="block max-w-[280px] break-all font-mono text-[13px] font-normal sm:max-w-[340px]">{r.invoiceHash}</span> },
              {
                label: t.receivable.contract,
                value: (
                  <a className="link font-normal" href={addressUrl(MARKET_ADDRESS!)} target="_blank" rel="noreferrer">
                    {t.receivable.explorer} ↗
                  </a>
                ),
              },
            ]}
          />
        </DetailsBox>
          </Cell>
        </Col>
      </Split>
      <SimLine
        summary={t.simulated.here.invoice(params ? duration(params.gracePeriod) : "…")}
        keys={["buyerPlayed", "serverRules", "grace", "invoiceCheck", "usdcPayout", "testUsdc"]}
      />
    </>
  );
}

export function ReceivableDetail() {
  return (
    <Gate needsWallet={false}>
      <Link
        href="/start"
        className="link -mb-2 text-[16px]"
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
