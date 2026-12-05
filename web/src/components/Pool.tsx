"use client";

import { useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { addressUrl, POOL_ADDRESS, POOL_SHARE_DECIMALS, USDC_DECIMALS } from "@/lib/config";
import { bpsToPercent, percent, shortAddr, usdc } from "@/lib/format";
import { sameAddress, Status, type Receivable } from "@/lib/receivable";
import { useDemoStatus, usePoolDemoStep } from "@/hooks/useDemo";
import { usePoolAccount, usePoolState } from "@/hooks/usePool";
import { useReceivables } from "@/hooks/useReceivables";
import { useTx } from "@/hooks/useTx";
import { SimLine } from "./Mocks";
import { Cell, Col, Split } from "./Page";
import { PoolCaps, PoolCheck } from "./PoolCheck";
import { ShareHistory } from "./ShareHistory";
import { StatusPill } from "./Receivable";
import { useSteps } from "./ReceivableDetail";
import { TxStatus, txButton } from "./TxStatus";
import { BigAmount, Button, Card, DetailsBox, ErrorText, H2, Icon, Row, Skel } from "./ui";
import { ConnectButtons, FaucetHint, useMounted, useOnFuji } from "./Wallet";

const shares = (v: bigint) =>
  new Intl.NumberFormat(t.locale, { maximumFractionDigits: 6 }).format(Number(formatUnits(v, POOL_SHARE_DECIMALS)));
const price6 = (v: bigint) => new Intl.NumberFormat(t.locale, { minimumFractionDigits: 6 }).format(Number(formatUnits(v, USDC_DECIMALS)));
const noUnit = (s: string) => s.replace(/ \S+$/, "");

/**
 * Every receivable the pool funded, read from the market (investor == pool), so repaid ones stay listed after the
 * pool prunes them from activeInvoices(). The value in NAV comes from invoiceValue() for the ids the pool still
 * tracks; a pruned (repaid or defaulted) receivable adds nothing to NAV.
 */
function Exposures() {
  const q = usePoolState();
  const all = useReceivables();
  const value = new Map((q.data?.exposures ?? []).map((e) => [e.r.id, e.value]));
  const rows = (all.data ?? [])
    .filter((r) => sameAddress(r.investor, POOL_ADDRESS))
    .sort((a, b) => Number(b.id - a.id))
    .map((r) => ({ r, value: value.get(r.id) ?? 0n }));
  return (
    <section className="space-y-4">
      <H2>{t.pool.exposures}</H2>
      {!q.data || !all.data ? (
        <p className="text-[16px] text-muted">{q.isError || all.isError ? t.common.error : t.common.loading}</p>
      ) : rows.length === 0 ? (
        <p className="rounded-card border border-dashed border-line px-5 py-5 text-[16px] text-muted">{t.pool.exposuresEmpty}</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          {rows.map(({ r, value }) => (
            <Row
              key={r.id.toString()}
              href={`/invoice?id=${r.id}`}
              amount={t.receivable.title(r.id.toString())}
              line={`${t.pool.rowLine(usdc(r.fundedAmount), shortAddr(r.buyer))}${value > 0n ? t.pool.rowValue(usdc(value)) : ""}`}
              pill={<PoolRowPill r={r} />}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** A pool row's pill: a repaid invoice says "Repaid under recourse" when the exporter paid (from the event log). */
function PoolRowPill({ r }: { r: Receivable }) {
  const logs = useSteps(r);
  const recourse = r.status === Status.Repaid && sameAddress(logs.data?.Repaid?.actor, r.seller);
  return <StatusPill r={r} recourse={recourse} />;
}

/** One amount input (Deposit or Withdraw) with Max, its hint, and the action button. */
function AmountForm({
  verb,
  max,
  hint,
  button,
  onSubmit,
  tx,
  blocked,
}: {
  verb: string;
  max: bigint;
  hint: string;
  button: (a: string) => string;
  onSubmit: (v: bigint) => void;
  tx: ReturnType<typeof useTx>;
  blocked?: React.ReactNode;
}) {
  const [raw, setRaw] = useState("");
  let v: bigint | null = null;
  try {
    v = raw.trim() ? parseUnits(raw.replace(",", ".").trim() as `${number}`, USDC_DECIMALS) : null;
  } catch {
    v = null;
  }
  const over = v !== null && v > max;
  const b = txButton(tx.state, button(v && v > 0n ? usdc(v) : ""));
  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (v && v > 0n && !over) onSubmit(v);
      }}
    >
      <label className="block space-y-2.5">
        <span className="block text-[16px] font-medium text-ink-2">{t.pool.amountLabel(verb)}</span>
        <span className="flex items-center gap-3 rounded-control border border-line bg-surface-2 py-1 pl-[22px] pr-2 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
          <input
            className="min-w-0 flex-1 bg-transparent py-3 text-[38px] font-semibold tracking-[-0.03em] tabular-nums text-ink outline-none placeholder:text-muted sm:text-[44px]"
            inputMode="decimal"
            placeholder="0"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
          <span className="text-[20px] font-semibold text-ink-2">USDC</span>
          <Button type="button" variant="secondary" size="sm" onClick={() => setRaw(formatUnits(max, USDC_DECIMALS))}>
            {t.pool.max}
          </Button>
        </span>
        <span className="block text-[15px] text-muted">{hint}</span>
        {over && <ErrorText>{t.pool.overIdle}</ErrorText>}
      </label>
      {blocked ?? (
        <>
          <Button type="submit" variant={tx.busy ? b.variant : "primary"} disabled={tx.busy || !v || v <= 0n || over}>
            {b.content}
          </Button>
          <TxStatus state={tx.state} onReset={tx.reset} label={button(v && v > 0n ? usdc(v) : "")} />
        </>
      )}
    </form>
  );
}

function Position() {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const acct = usePoolAccount(onFuji ? address : undefined);
  const dep = useTx();
  const wd = useTx();
  const [mode, setMode] = useState<"deposit" | "withdraw">("deposit");
  const mounted = useMounted();
  if (!mounted) return null;
  if (!address)
    return (
      <Card className="flex flex-col gap-4">
        <p className="text-[17px] text-ink-2">{t.pool.connect}</p>
        <ConnectButtons block />
      </Card>
    );
  if (!onFuji) return null; // the wrong-network card sits under the header
  const a = acct.data;
  if (!a) return <p className="text-[16px] text-muted">{acct.isError ? t.common.error : t.common.loading}</p>;
  const notAllowed = (
    <div className="flex items-start gap-3.5 rounded-card border border-danger-line bg-danger-bg p-5" role="status">
      <Icon name="lock" size={22} strokeWidth={2} className="mt-0.5 text-danger" />
      <div className="space-y-1">
        <p className="text-[15px] font-semibold text-danger">{t.pool.notDepositorTag}</p>
        <p className="text-[17px] font-semibold">{t.pool.notDepositorTitle}</p>
        <p className="text-[16px] leading-relaxed text-ink-2">{t.pool.notDepositorBody}</p>
      </div>
    </div>
  );
  return (
    <Card className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <H2>{t.pool.you}</H2>
        {a.isDepositor && (
          <span className="flex items-center gap-1.5 text-[15px] text-success">
            <Icon name="checkCircle" size={18} strokeWidth={2} />
            {t.pool.depositor}
          </span>
        )}
      </div>
      <div role="tablist" aria-label={t.pool.actionLabel} className="grid grid-cols-2 gap-1 rounded-control border border-line bg-surface-2 p-1">
        {(["deposit", "withdraw"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => setMode(k)}
            className={`h-[50px] rounded-[7px] text-[17px] font-semibold transition-colors ${mode === k ? "bg-line text-ink" : "text-muted hover:text-ink"}`}
          >
            {k === "deposit" ? t.pool.deposit : t.pool.withdraw}
          </button>
        ))}
      </div>
      {mode === "deposit" ? (
        <AmountForm
          key="deposit"
          verb={t.pool.deposit}
          max={a.usdcBalance}
          hint={t.pool.yourWallet(usdc(a.usdcBalance))}
          button={(x) => t.pool.depositBtn(x)}
          tx={dep}
          blocked={a.isDepositor ? undefined : notAllowed}
          onSubmit={(v) => dep.run({ call: { to: "pool", functionName: "deposit", args: [v, address] }, spend: v })}
        />
      ) : (
        <AmountForm
          key="withdraw"
          verb={t.pool.withdraw}
          max={a.maxWithdraw}
          hint={t.pool.withdrawable(usdc(a.maxWithdraw))}
          button={(x) => t.pool.withdrawBtn(x)}
          tx={wd}
          blocked={a.isDepositor || a.shares > 0n ? undefined : notAllowed}
          onSubmit={(v) => wd.run({ call: { to: "pool", functionName: "withdraw", args: [v, address, address] } })}
        />
      )}
      <dl className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-3">
        {[
          [t.pool.shares, shares(a.shares)],
          [t.pool.worth, noUnit(usdc(a.worth))],
          [t.pool.maxWithdraw, noUnit(usdc(a.maxWithdraw))],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[15px] text-muted">{k}</dt>
            <dd className="mt-1 truncate text-[20px] font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <FaucetHint />
    </Card>
  );
}

/**
 * Try the pool with no allowlisted wallet: the team's demo participating institution (an allowlisted test wallet
 * on the server) deposits a small fixed amount or withdraws its demo deposits, as real transactions.
 * The server enforces the limits (see runPoolDemoStep); this card only shows them.
 */
function PoolDemo() {
  const status = useDemoStatus();
  const dep = usePoolDemoStep();
  const wd = usePoolDemoStep();
  const p = status.data?.pool;
  if (!status.data) return null; // the rest of the page doesn't wait for this card
  if (!p || !p.isDepositor)
    return (
      <Card className="flex flex-col gap-2">
        <H2>{t.pool.demo.title}</H2>
        <p className="text-[16px] text-muted">{t.pool.demo.unavailable}</p>
      </Card>
    );
  const step = usdc(BigInt(p.stepUsdc));
  const extra = BigInt(p.extraUsdc);
  const busy = dep.busy || wd.busy;
  const b1 = txButton(dep.state, t.pool.demo.deposit(step));
  const b2 = txButton(wd.state, t.pool.demo.withdraw(step));
  return (
    <Card className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <H2>{t.pool.demo.title}</H2>
        <span className="text-[14px] font-medium uppercase tracking-[0.08em] text-muted">{t.demo.tag}</span>
      </div>
      <p className="text-[17px] leading-relaxed text-ink-2">{t.pool.demo.lead(step)}</p>
      <p className="text-[16px] text-ink-2">
        {t.pool.demo.wallet}:{" "}
        <a className="link font-mono" href={addressUrl(p.address)} target="_blank" rel="noreferrer">
          {shortAddr(p.address)} ↗
        </a>
        {" · "}
        {t.pool.demo.outstanding(usdc(extra))}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="button" variant={dep.busy ? b1.variant : "primary"} disabled={busy} onClick={() => dep.run("pool-deposit")}>
          {b1.content}
        </Button>
        <Button type="button" variant={wd.busy ? b2.variant : "secondary"} disabled={busy || extra === 0n} onClick={() => wd.run("pool-withdraw")}>
          {b2.content}
        </Button>
      </div>
      <TxStatus state={dep.state} onReset={dep.reset} label={t.pool.demo.deposit(step)} />
      <TxStatus state={wd.state} onReset={wd.reset} label={t.pool.demo.withdraw(step)} />
      <p className="text-[14px] text-muted">{t.pool.demo.limits(step)}</p>
    </Card>
  );
}

export function PoolScreen() {
  const q = usePoolState();
  const s = q.data;
  const funded = s ? s.nav - s.idle : 0n;
  const idleShare = s && s.nav > 0n ? Number(s.idle) / Number(s.nav) : null;
  return (
    <>
      <p className="-mt-2 text-[18px] font-semibold leading-relaxed text-ink">{t.home.notManager}</p>
      <Split>
        <Col>
          <Cell order={1}>
      <Card className="flex flex-col gap-5">
        <div>
          <p className="mb-1.5 text-[16px] text-ink-2">{t.pool.sharePrice}</p>
          <BigAmount value={s ? price6(s.sharePrice) : <Skel ch={8} />} />
          <p className="mt-1.5 text-[14px] text-muted">{t.pool.sharePriceSub}</p>
        </div>
        {idleShare !== null && (
          <div className="space-y-2">
            <div
              className="h-2.5 overflow-hidden rounded-full bg-line"
              role="img"
              aria-label={`${t.pool.splitLabel}: ${t.pool.split(percent(idleShare), percent(1 - idleShare))}`}
            >
              <div className="h-full rounded-full bg-muted" style={{ width: `${idleShare * 100}%` }} />
            </div>
            <p className="text-[15px] text-muted">
              {t.pool.split(percent(idleShare), percent(1 - idleShare))}
              {funded <= 0n ? t.pool.nothingOut : ""}
            </p>
          </div>
        )}
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            [t.pool.nav, s ? noUnit(usdc(s.nav)) : "…", t.pool.navSub],
            [t.pool.idle, s ? noUnit(usdc(s.idle)) : "…", t.pool.idleSub],
            [t.pool.supply, s ? shares(s.supply) : "…", undefined],
          ].map(([k, v, sub]) => (
            <div key={k} className="min-w-0 rounded-control border border-line bg-surface-2 px-4 py-3.5" title={sub}>
              <dt className="text-[14px] text-muted sm:text-[15px]">{k}</dt>
              <dd className="mt-1 truncate text-[18px] font-semibold tabular-nums sm:text-[22px]">{v === "…" ? <Skel /> : v}</dd>
            </div>
          ))}
        </dl>
        {q.isError && <ErrorText>{t.common.error}</ErrorText>}
      </Card>
          </Cell>
          <Cell order={2}>
            <PoolCaps />
          </Cell>
          <Cell order={4}>
            <PoolDemo />
            <Position />
          </Cell>
        </Col>
        <Col>
          <Cell order={3}>
            <ShareHistory />
          </Cell>
          <Cell order={5}>
            <PoolCheck />
          </Cell>
          <Cell order={6}>
            <Exposures />
          </Cell>
        </Col>
      </Split>
      <div className="flex flex-col gap-3">
        <DetailsBox summary={t.pool.how}>
          <ul className="list-disc space-y-2.5 pl-6">
            <li>{t.pool.lead}</li>
            <li>{t.poolCheck.fixed}</li>
            <li>{t.pool.history.lead}</li>
            <li>{t.poolCheck.lead}</li>
            {s && <li>{t.pool.caps(bpsToPercent(s.maxInvoiceBps), bpsToPercent(s.maxBuyerBps), String(Math.round(s.maxTenorDays)))}</li>}
            <li>{t.pool.navSub}.</li>
            <li>{t.pool.limitsNav}</li>
            <li>
              {t.pool.limitsIdle}{" "}
              <a className="link" href={addressUrl(POOL_ADDRESS!)} target="_blank" rel="noreferrer">
                {t.pool.explorer} ↗
              </a>
            </li>
          </ul>
        </DetailsBox>
        <SimLine summary={t.simulated.here.pool} keys={["kyc", "testUsdc"]} />
      </div>
    </>
  );
}
