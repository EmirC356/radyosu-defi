"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { readContract, simulateContract } from "@wagmi/core";
import { BaseError, ContractFunctionRevertedError } from "viem";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import { marketAbi } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS, POOL_ADDRESS } from "@/lib/config";
import { bpsToPercent, dateFromSec, usdc } from "@/lib/format";
import { poolAbi } from "@/lib/poolAbi.generated";
import { Status } from "@/lib/receivable";
import { usePoolState } from "@/hooks/usePool";
import { useReceivables } from "@/hooks/useReceivables";
import { Button, Card, H2, Notice, Skel, Spinner, inputCls } from "./ui";

/** Pool errors plus the market's, because fundInvoice calls market.fund and its reverts bubble up unchanged. */
const checkAbi = [...poolAbi, ...marketAbi.filter((x) => x.type === "error")] as const;

type Answer =
  | { ok: true; price: bigint }
  | { ok: false; name: string; args: readonly unknown[] }
  | { ok: false; name: "unknown"; args: readonly [string] };

/**
 * "Would this be funded?": a read-only eth_call of PeshinPool.fundInvoice(id), sent as the pool's current
 * underwriter. Nothing is signed or sent; the answer is the contract's own (decoded revert or success).
 */
async function checkInvoice(config: ReturnType<typeof useConfig>, id: bigint): Promise<Answer> {
  const underwriter = await readContract(config, { address: POOL_ADDRESS!, abi: poolAbi, chainId: CHAIN.id, functionName: "underwriter" });
  try {
    await simulateContract(config, {
      address: POOL_ADDRESS!,
      abi: checkAbi,
      chainId: CHAIN.id,
      functionName: "fundInvoice",
      args: [id],
      account: underwriter,
    });
    const [price] = await readContract(config, {
      address: MARKET_ADDRESS!,
      abi: marketAbi,
      chainId: CHAIN.id,
      functionName: "quote",
      args: [id],
    });
    return { ok: true, price };
  } catch (e) {
    const reverted = e instanceof BaseError ? e.walk((x) => x instanceof ContractFunctionRevertedError) : null;
    if (reverted instanceof ContractFunctionRevertedError && reverted.data?.errorName) {
      return { ok: false, name: reverted.data.errorName, args: reverted.data.args ?? [] };
    }
    return { ok: false, name: "unknown", args: [e instanceof BaseError ? e.shortMessage : String(e)] };
  }
}

/** The contract's answer in plain words. Amounts and dates come from the revert data itself. */
function answerText(a: Answer, maxTenorDays: number | null): { tone: "success" | "danger"; title: string; body: string } {
  if (a.ok) return { tone: "success", title: t.poolCheck.yes, body: t.poolCheck.yesBody(usdc(a.price)) };
  const [x, y] = a.args as readonly bigint[];
  switch (a.name) {
    case "NotConfirmed":
      return { tone: "danger", title: t.poolCheck.notConfirmed, body: t.poolCheck.notConfirmedBody(t.pill.byStatus[Number(x)] ?? "") };
    case "TenorTooLong":
      return { tone: "danger", title: t.poolCheck.tenor, body: t.poolCheck.tenorBody(dateFromSec(x), dateFromSec(y), String(maxTenorDays ?? "…")) };
    case "InvoiceCapExceeded":
      return { tone: "danger", title: t.poolCheck.invoiceCap, body: t.poolCheck.invoiceCapBody(usdc(x), usdc(y)) };
    case "BuyerCapExceeded":
      return { tone: "danger", title: t.poolCheck.buyerCap, body: t.poolCheck.buyerCapBody(usdc(x), usdc(y)) };
    case "InsufficientIdle":
      return { tone: "danger", title: t.poolCheck.idle, body: t.poolCheck.idleBody(usdc(x), usdc(y)) };
    case "TooManyActive":
      return { tone: "danger", title: t.poolCheck.tooMany, body: t.poolCheck.tooManyBody };
    case "unknown":
      return { tone: "danger", title: t.poolCheck.failed, body: String(a.args[0]) };
    default:
      // A market rule (PastDue, InvalidStatus, …): name it as the contract does.
      return { tone: "danger", title: t.poolCheck.marketRule(a.name), body: t.poolCheck.marketRuleBody };
  }
}

export function PoolCheck() {
  const config = useConfig();
  const pool = usePoolState().data;
  const all = useReceivables().data;
  const [picked, setPicked] = useState<string>("");
  const [asked, setAsked] = useState<bigint | null>(null);
  const ids = [...(all ?? [])].sort((a, b) => Number(b.id - a.id));
  // Default to a buyer-confirmed invoice (the only kind the pool may fund), else the newest.
  const fallback = (ids.find((r) => r.status === Status.Confirmed) ?? ids[0])?.id.toString() ?? "";
  const choice = picked || fallback;
  const q = useQuery({
    queryKey: ["pool-check", POOL_ADDRESS, asked?.toString()],
    enabled: asked !== null && !!POOL_ADDRESS,
    queryFn: () => checkInvoice(config, asked!),
    staleTime: 0,
    gcTime: 0,
  });
  const a = q.data ? answerText(q.data, pool ? Math.round(pool.maxTenorDays) : null) : null;

  return (
    <section aria-labelledby="poolcheck" className="flex flex-col gap-4">
      <H2 id="poolcheck">{t.poolCheck.title}</H2>
      <Card className="flex flex-col gap-5">
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            if (choice) {
              setAsked(BigInt(choice));
              if (asked?.toString() === choice) q.refetch();
            }
          }}
        >
          <label className="flex min-w-0 flex-1 flex-col gap-2">
            <span className="text-[16px] font-medium text-ink-2">{t.poolCheck.pick}</span>
            <select className={inputCls} value={choice} onChange={(e) => setPicked(e.target.value)} disabled={!all}>
              {!all && <option value="">{t.common.loading}</option>}
              {ids.map((r) => (
                <option key={r.id.toString()} value={r.id.toString()}>
                  {t.poolCheck.option(r.id.toString(), usdc(r.faceAmount), t.pill.byStatus[r.status], dateFromSec(r.dueDate))}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" size="custom" className="h-[58px] shrink-0 rounded-input px-6 text-[17px] font-semibold" disabled={!choice || q.isFetching}>
            {q.isFetching ? <Spinner size={20} /> : null}
            {t.poolCheck.ask}
          </Button>
        </form>
        <p className="text-[14px] leading-relaxed text-muted">{t.poolCheck.how}</p>
        {a && !q.isFetching && (
          <div aria-live="polite">
            <Notice tone={a.tone} title={`${t.receivable.title(asked!.toString())} · ${a.title}`}>
              {a.body}
            </Notice>
          </div>
        )}
        {q.isError && <Notice tone="danger" title={t.poolCheck.failed}>{t.common.error}</Notice>}
      </Card>
    </section>
  );
}

/** The three caps fixed in the pool contract, as number chips (always on screen). */
export function PoolCaps() {
  const pool = usePoolState().data;
  const invoiceCap = pool ? (pool.nav * BigInt(pool.maxInvoiceBps)) / 10_000n : null;
  const buyerCap = pool ? (pool.nav * BigInt(pool.maxBuyerBps)) / 10_000n : null;
  return (
    <section aria-label={t.poolCheck.capsLabel} className="flex flex-col gap-2.5">
      <p className="font-mono text-[13px] font-medium uppercase tracking-[0.1em] text-muted">{t.poolCheck.capsLabel}</p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          [t.poolCheck.capInvoice, pool ? t.poolCheck.capOf(bpsToPercent(pool.maxInvoiceBps)) : "…", invoiceCap !== null ? t.poolCheck.capNow(usdc(invoiceCap)) : ""],
          [t.poolCheck.capBuyer, pool ? t.poolCheck.capOf(bpsToPercent(pool.maxBuyerBps)) : "…", buyerCap !== null ? t.poolCheck.capNow(usdc(buyerCap)) : ""],
          [t.poolCheck.capTenor, pool ? t.poolCheck.capDays(String(Math.round(pool.maxTenorDays))) : "…", t.poolCheck.capTenorSub],
        ].map(([k, v, sub]) => (
          <div key={k} className="rounded-control border border-onchain-line bg-onchain px-4 py-3.5">
            <p className="text-[14px] text-muted sm:text-[15px]">{k}</p>
            <p className="mt-1 text-[20px] font-semibold tabular-nums">{v === "…" ? <Skel /> : v}</p>
            {sub && <p className="mt-0.5 text-[14px] text-muted">{sub}</p>}
          </div>
        ))}
      </div>
    </section>
  );
}
