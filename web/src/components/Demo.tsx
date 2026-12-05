"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { waitForTransactionReceipt } from "@wagmi/core";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import { CHAIN } from "@/lib/config";
import { saveTx } from "@/lib/txlog";
import { usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { capText, demoErrorText, useDemoStatus, useDemoStep, type DemoReply, type DemoStatus, type DemoStepName } from "@/hooks/useDemo";
import { useEconomics } from "./Receivable";
import { TxLink, TxStatus, txButton } from "./TxStatus";
import { NoGasPanel } from "./Wallet";
import { SimMark } from "./Mocks";
import { Button, ButtonLink, Card, Icon, Spinner } from "./ui";

/** The step the demo counterparties can take next on this receivable, if any. */
export function nextStep(r: Receivable): DemoStepName | null {
  if (r.status === Status.Registered && !isPastDue(r)) return "confirm";
  if (r.status === Status.Confirmed && !isPastDue(r)) return "fund";
  if (r.status === Status.Funded || r.status === Status.Defaulted) return "repay";
  return null;
}

/** Why the demo wallet can't do this step right now, read from the status endpoint before anyone clicks. */
function blocker(step: DemoStepName, s: DemoStatus, r: Receivable, price: bigint): string | null {
  const w = s.wallets;
  if (!w) return t.demo.unavailable;
  if (step === "fund") {
    if (!w.funderAllowed) return t.demo.errors["funder-not-allowed"];
    if (!w.funderGasOk) return t.demo.errors["low-gas"];
    if (BigInt(w.funderUsdc) < price) return t.demo.errors["low-usdc"];
  } else {
    if (!w.buyerGasOk) return t.demo.errors["low-gas"];
    if (step === "repay" && BigInt(w.buyerUsdc) < r.faceAmount) return t.demo.errors["low-usdc"];
  }
  return null;
}

/** Home "Try it now": the one-wallet path and the live run, when the demo wallets are set up on this server. */
export function TryIt({ title }: { title: ReactNode }) {
  const s = useDemoStatus().data;
  return (
    <section id="try" data-reveal aria-labelledby="tryh" className="scroll-mt-24 pb-10 pt-16 sm:pt-20">
      <div className="mb-10">{title}</div>
      <div className="mb-5 max-w-[640px] empty:hidden">
        <NoGasPanel />
      </div>
      {s?.configured ? (
        <div className="grid gap-5 md:grid-cols-2">
          <JudgePath />
          <LiveRun />
        </div>
      ) : (
        <Card className="max-w-[640px] space-y-3 text-[18px] leading-relaxed text-ink-2">
          <p>{t.home.needs}</p>
          <p className="text-[15px] text-muted">{t.home.roles}</p>
        </Card>
      )}
    </section>
  );
}

/** The one-wallet path for judges. Shown only when the demo wallets are set up on this server. */
export function JudgePath() {
  const s = useDemoStatus().data;
  if (!s?.configured) return null;
  return (
    <div className="flex flex-col gap-[22px] rounded-card border border-line bg-surface p-7 sm:p-10">
      <h3 className="text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">{t.demo.judgeTitle}</h3>
      <ol className="flex list-decimal flex-col gap-3.5 pl-6 text-[17px] leading-relaxed text-ink-soft sm:text-[18px]">
        {t.demo.judgeSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <ButtonLink href="/seller" className="mt-auto self-start px-[26px] py-4">
        {t.home.start} <span aria-hidden>→</span>
      </ButtonLink>
      <p className="border-t border-line pt-4 text-[15px] leading-relaxed text-muted">{t.home.roles}</p>
    </div>
  );
}

/** True when the receivable is addressed to the team's demo buyer, so the simulated steps apply. */
export function useIsDemoReceivable(r: Receivable) {
  const s = useDemoStatus().data;
  return !!s?.configured && sameAddress(r.buyer, s.buyer);
}

/**
 * Simulated counterparty step for one-wallet users: the team's demo buyer confirms and repays,
 * the demo funder funds. Labelled simulated; every step is a real Fuji transaction with a link.
 * `variant`: coral when it is the next step's main action, outlined when it is the alternative ("Let the demo buyer sign").
 */
export function DemoAction({ r, variant = "primary" }: { r: Receivable; variant?: "primary" | "secondary" }) {
  const status = useDemoStatus();
  const { state, run, reset, busy } = useDemoStep();
  const { price } = useEconomics(r);
  const s = status.data;
  if (!s?.configured || !sameAddress(r.buyer, s.buyer)) return null;

  const step = nextStep(r);
  // Keep showing the result of the last step after the receivable moved on.
  if (!step && state.phase === "idle") return null;

  const overCap = r.faceAmount > BigInt(s.capUsdc);
  const blocked = step ? (overCap ? t.demo.overCap(capText(s)) : blocker(step, s, r, price)) : null;
  const label = step
    ? `${t.demo.actions[step]}${step === "fund" ? ` (${usdc(price)})` : step === "repay" ? ` (${usdc(r.faceAmount)})` : ""}`
    : "";
  const b = txButton(state.phase === "checking" ? { ...state, phase: "approve-pending" } : state, label);

  return (
    <div className="space-y-3">
      <p className="flex flex-wrap items-center gap-2.5 text-[15px] text-muted">
        <SimMark k="buyerPlayed" />
        {t.demo.title}
      </p>
      {step && (
        <Button
          variant={busy ? b.variant : variant}
          size="lg"
          className={variant === "secondary" && !busy ? "w-full" : ""}
          disabled={busy || !!blocked}
          onClick={() => run(step, r.id)}
        >
          {b.content}
        </Button>
      )}
      {blocked && (
        <p className="flex items-start gap-1.5 text-[15px] text-danger">
          <Icon name="x" size={16} className="mt-1" />
          {blocked}
        </p>
      )}
      {state.phase === "checking" && <p className="text-[15px] text-muted">{t.demo.sending}</p>}
      {state.phase !== "checking" && <TxStatus state={state} onReset={reset} label={step ? t.demo.actions[step] : undefined} />}
    </div>
  );
}

type LiveStep = "register" | DemoStepName;
const LIVE_STEPS: LiveStep[] = ["register", "confirm", "fund", "repay"];
type LiveState = { step: LiveStep; phase: "pending" | "done" | "error"; hash?: string; message?: string };

/**
 * "Watch a live run" for visitors with no wallet: the team's demo seller registers a small receivable to the demo
 * buyer, then the demo buyer and funder do the rest. Every step is a real Fuji transaction, shown as it happens.
 * Disabled (with a reason) when the server has no DEMO_SELLER_KEY. Once started, the progress replaces the card.
 */
export function LiveRun() {
  const s = useDemoStatus().data;
  const config = useConfig();
  const queryClient = useQueryClient();
  const [steps, setSteps] = useState<LiveState[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  if (!s?.configured) return null;
  const enabled = !!s.seller && !!s.wallets?.sellerGasOk;

  async function post(step: LiveStep, body?: object): Promise<DemoReply & { id?: string }> {
    try {
      const res = await fetch(`/api/demo/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) });
      return await res.json();
    } catch {
      return { ok: false, code: "rpc" };
    }
  }

  async function run() {
    setRunning(true);
    setSteps([]);
    setId(null);
    let rid: string | null = null;
    const set = (st: LiveState) => setSteps((prev) => [...prev.filter((p) => p.step !== st.step), st]);
    for (const step of LIVE_STEPS) {
      set({ step, phase: "pending" });
      const reply = await post(step, step === "register" ? undefined : { id: rid });
      if (!reply.ok) {
        set({ step, phase: "error", message: demoErrorText(reply) });
        break;
      }
      if (step === "register") {
        rid = reply.id ?? null;
        setId(rid);
      } else {
        const rc = await waitForTransactionReceipt(config, { hash: reply.hash, chainId: CHAIN.id }).catch(() => null);
        if (rc?.status !== "success") {
          set({ step, phase: "error", hash: reply.hash, message: t.tx.reverted });
          break;
        }
        saveTx(BigInt(rid!), ({ confirm: "Confirmed", fund: "Funded", repay: "Repaid" } as const)[step], reply.hash);
      }
      if (step === "register") saveTx(BigInt(rid!), "Registered", reply.hash);
      set({ step, phase: "done", hash: reply.hash });
    }
    setRunning(false);
    queryClient.invalidateQueries();
  }

  const started = steps.length > 0;
  const done = steps.filter((x) => x.phase === "done").length;
  const allDone = done === LIVE_STEPS.length;
  const current = Math.min(done + 1, LIVE_STEPS.length);

  return (
    <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-7 sm:p-10" aria-live="polite">
      {!started ? (
        <>
          <h3 className="text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">{t.liveRun.title}</h3>
          <p className="text-[17px] leading-relaxed text-ink-soft sm:text-[18px]">{t.liveRun.lead}</p>
          <Button variant="secondary" size="custom" className="mt-auto h-[58px] self-start rounded-control !border-future !bg-transparent hover:!bg-btn-2 px-[26px] text-[18px] font-semibold" disabled={!enabled || running} onClick={run}>
            {t.liveRun.start}
          </Button>
          {!enabled && <p className="text-[15px] text-muted">{t.liveRun.disabled}</p>}
        </>
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-2.5 text-[15px] text-muted">
            <SimMark k="buyerPlayed" />
            {t.simulated.label} · {t.liveRun.simTag}
          </p>
          <h3 className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[28px]">
            {allDone ? t.liveRun.done(id ?? "") : t.liveRun.progress(id, current, LIVE_STEPS.length)}
          </h3>
          <div className="h-2 overflow-hidden rounded-[6px] bg-line" role="progressbar" aria-valuemin={0} aria-valuemax={LIVE_STEPS.length} aria-valuenow={done}>
            <div className="h-2 bg-ink transition-[width] duration-500" style={{ width: `${(done / LIVE_STEPS.length) * 100}%` }} />
          </div>
          <ol className="flex flex-col gap-3.5 text-[17px] sm:text-[18px]">
            {LIVE_STEPS.map((step) => {
              const st = steps.find((x) => x.step === step);
              return (
                <li key={step} className={`flex flex-wrap items-center gap-3 ${!st ? "text-muted" : ""}`}>
                  {st?.phase === "done" ? (
                    <Icon name="check" size={22} className="text-success" />
                  ) : st?.phase === "error" ? (
                    <Icon name="x" size={22} className="text-danger" />
                  ) : st?.phase === "pending" ? (
                    <Spinner size={22} />
                  ) : (
                    <span className="h-[22px] w-[22px] shrink-0 rounded-full border-2 border-dashed border-future" />
                  )}
                  <span className={`flex-1 ${st?.phase === "pending" ? "font-semibold" : ""}`}>{t.liveRun.steps[step]}</span>
                  {st?.hash && <TxLink hash={st.hash} short />}
                  {st?.message && (
                    <span className="flex w-full items-start gap-1.5 pl-[34px] text-[15px] text-danger">
                      <span className="font-semibold">{t.tx.errorTitle}:</span> {st.message}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          {/* After a failed step the invoice link stays, so the run can be finished from the invoice page. */}
          {id && (
            <Link className="link text-[17px] font-semibold" href={`/invoice?id=${id}`}>
              {t.liveRun.open(id)} →
            </Link>
          )}
          {!running && (
            <Button variant="secondary" size="sm" className="self-start" disabled={!enabled} onClick={run}>
              {t.liveRun.start}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
