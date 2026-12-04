"use client";

import Link from "next/link";
import { useState } from "react";
import { formatUnits, parseUnits } from "viem";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { addressUrl, POOL_ADDRESS, POOL_SHARE_DECIMALS, txUrl, USDC_DECIMALS } from "@/lib/config";
import { fetchSteps } from "@/lib/events";
import { bpsToPercent, shortAddr, usdc } from "@/lib/format";
import { sameAddress, type Receivable } from "@/lib/receivable";
import { usePoolAccount, usePoolState } from "@/hooks/usePool";
import { useReceivables } from "@/hooks/useReceivables";
import { useTx } from "@/hooks/useTx";
import { useQuery } from "@tanstack/react-query";
import { Mocks } from "./Mocks";
import { Stat } from "./Receivable";
import { TxStatus } from "./TxStatus";
import { Button, Card, Field, H2, inputCls, Notice, StatusBadge } from "./ui";
import { ConnectButtons, FaucetHint, useMounted, useOnFuji } from "./Wallet";

const shares = (v: bigint) =>
  new Intl.NumberFormat(t.locale, { maximumFractionDigits: 6 }).format(Number(formatUnits(v, POOL_SHARE_DECIMALS)));
const price6 = (v: bigint) => `${new Intl.NumberFormat(t.locale, { minimumFractionDigits: 6 }).format(Number(formatUnits(v, USDC_DECIMALS)))} USDC`;

function FundedTxLink({ r }: { r: Receivable }) {
  const q = useQuery({ queryKey: ["steps", r.id.toString(), r.status], queryFn: () => fetchSteps(r.id), staleTime: 60_000 });
  const hash = q.data?.Funded?.hash;
  return hash ? (
    <a className="text-primary underline" href={txUrl(hash)} target="_blank" rel="noreferrer">
      tx ↗
    </a>
  ) : null;
}

/**
 * Every receivable the pool funded, read from the market (investor == pool), so repaid ones stay listed after the
 * pool prunes them from activeInvoices(). "Value in NAV" comes from invoiceValue() for the ids the pool still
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
    <section className="space-y-3">
      <H2>{t.pool.exposures}</H2>
      {!q.data || !all.data ? (
        <p className="text-sm text-muted">{q.isError || all.isError ? t.common.error : t.common.loading}</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted">{t.pool.exposuresEmpty}</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface text-[11px] uppercase tracking-[0.12em] text-muted">
              <tr>
                {[t.pool.colId, t.pool.colBuyer, t.pool.colCost, t.pool.colValue, t.pool.colStatus].map((c) => (
                  <th key={c} scope="col" className="px-4 py-2.5 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, value }) => (
                <tr key={r.id.toString()} className="border-t border-line">
                  <td className="px-4 py-3">
                    <Link className="text-primary underline" href={`/invoice?id=${r.id}`}>
                      #{r.id.toString()}
                    </Link>{" "}
                    <FundedTxLink r={r} />
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <a className="underline decoration-line hover:text-primary" href={addressUrl(r.buyer)} target="_blank" rel="noreferrer">
                      {shortAddr(r.buyer)}
                    </a>
                  </td>
                  <td className="px-4 py-3">{usdc(r.fundedAmount)}</td>
                  <td className="px-4 py-3">{usdc(value)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={r.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AmountForm({ label, max, button, onSubmit, busy }: { label: string; max: bigint; button: (a: string) => string; onSubmit: (v: bigint) => void; busy: boolean }) {
  const [raw, setRaw] = useState("");
  let v: bigint | null = null;
  try {
    v = raw.trim() ? parseUnits(raw.replace(",", ".").trim() as `${number}`, USDC_DECIMALS) : null;
  } catch {
    v = null;
  }
  const over = v !== null && v > max;
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (v && v > 0n && !over) onSubmit(v);
      }}
    >
      <Field label={label} error={over ? t.pool.overIdle : undefined}>
        <div className="flex gap-2">
          <input className={inputCls} inputMode="decimal" placeholder="0.00" value={raw} onChange={(e) => setRaw(e.target.value)} />
          <Button type="button" variant="secondary" className="shrink-0" onClick={() => setRaw(formatUnits(max, USDC_DECIMALS))}>
            {t.pool.max}
          </Button>
        </div>
      </Field>
      <Button type="submit" variant="secondary" disabled={busy || !v || v <= 0n || over}>
        {button(v && v > 0n ? usdc(v) : "")}
      </Button>
    </form>
  );
}

function Position() {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const acct = usePoolAccount(onFuji ? address : undefined);
  const dep = useTx();
  const wd = useTx();
  const mounted = useMounted();
  if (!mounted) return null;
  if (!address || !onFuji)
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm">{t.pool.connect}</p>
        <ConnectButtons />
      </Card>
    );
  const a = acct.data;
  if (!a) return <p className="text-sm text-muted">{acct.isError ? t.common.error : t.common.loading}</p>;
  return (
    <Card className="space-y-5">
      <H2>{t.pool.you}</H2>
      {a.isDepositor ? (
        <Notice tone="success">✓ {t.pool.depositor}</Notice>
      ) : (
        <Notice tone="danger">
          <p className="font-medium">{t.pool.notDepositor}</p>
          <p className="mt-1 text-xs text-muted">{t.pool.notDepositorBody}</p>
        </Notice>
      )}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Stat label={t.pool.shares} value={shares(a.shares)} />
        <Stat label={t.pool.worth} value={usdc(a.worth)} />
        <Stat label={t.pool.maxWithdraw} value={usdc(a.maxWithdraw)} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        {a.isDepositor && (
          <div>
            <AmountForm
              label={`${t.pool.deposit} · ${t.wallet.balance(usdc(a.usdcBalance))}`}
              max={a.usdcBalance}
              button={(x) => t.pool.depositBtn(x)}
              busy={dep.busy}
              onSubmit={(v) => dep.run({ call: { to: "pool", functionName: "deposit", args: [v, address] }, spend: v })}
            />
            <TxStatus state={dep.state} onReset={dep.reset} />
          </div>
        )}
        {(a.isDepositor || a.shares > 0n) && (
          <div>
            <AmountForm
              label={t.pool.withdraw}
              max={a.maxWithdraw}
              button={(x) => t.pool.withdrawBtn(x)}
              busy={wd.busy}
              onSubmit={(v) => wd.run({ call: { to: "pool", functionName: "withdraw", args: [v, address, address] } })}
            />
            <TxStatus state={wd.state} onReset={wd.reset} />
          </div>
        )}
      </div>
      <FaucetHint />
    </Card>
  );
}

export function PoolScreen() {
  const q = usePoolState();
  const s = q.data;
  return (
    <>
      <p className="max-w-3xl text-sm text-muted">{t.pool.lead}</p>
      <Card>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Stat label={t.pool.sharePrice} value={s ? price6(s.sharePrice) : "…"} sub={t.pool.sharePriceSub} />
          <Stat label={t.pool.nav} value={s ? usdc(s.nav) : "…"} sub={t.pool.navSub} />
          <Stat label={t.pool.idle} value={s ? usdc(s.idle) : "…"} sub={t.pool.idleSub} />
          <Stat label={t.pool.supply} value={s ? shares(s.supply) : "…"} />
        </div>
        {s && (
          <p className="mt-4 text-xs text-muted">
            {t.pool.caps(bpsToPercent(s.maxInvoiceBps), bpsToPercent(s.maxBuyerBps), String(Math.round(s.maxTenorDays)))}{" "}
            <a className="text-primary underline" href={addressUrl(POOL_ADDRESS!)} target="_blank" rel="noreferrer">
              {t.pool.explorer}
            </a>
          </p>
        )}
        {q.isError && <p className="mt-3 text-sm text-danger">{t.common.error}</p>}
      </Card>
      <Notice tone="warning">{t.pool.limits}</Notice>
      <Exposures />
      <Position />
      <Mocks keys={["kyc", "testUsdc"]} />
    </>
  );
}
