"use client";

import Link from "next/link";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { waitForTransactionReceipt } from "@wagmi/core";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import { CHAIN, txUrl } from "@/lib/config";
import { saveTx } from "@/lib/txlog";
import { usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { capText, demoErrorText, useDemoStatus, useDemoStep, type DemoReply, type DemoStatus, type DemoStepName } from "@/hooks/useDemo";
import { useEconomics } from "./Receivable";
import { TxStatus } from "./TxStatus";
import { Button, SimBadge } from "./ui";

/** The step the demo counterparties can take next on this receivable, if any. */
function nextStep(r: Receivable): DemoStepName | null {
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

/** Home page: the one-wallet path for judges. Shown only when the demo wallets are set up on this server. */
export function JudgePath() {
  const s = useDemoStatus().data;
  if (!s?.configured) return null;
  return (
    <div className="rounded-card border border-sim/30 bg-sim/[0.05] p-5">
      <div className="flex flex-wrap items-center gap-2">
        <SimBadge />
        <h3 className="font-semibold">{t.demo.judgeTitle}</h3>
      </div>
      <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm">
        {t.demo.judgeSteps.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className="mt-3 text-xs text-muted">
        {t.demo.lead} {t.demo.cap(capText(s))}
      </p>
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
 */
export function DemoAction({ r, compact = false }: { r: Receivable; compact?: boolean }) {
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

  return (
    <div className={`space-y-2.5 rounded-card border border-sim/30 bg-sim/[0.05] p-3 ${compact ? "" : "max-w-xl"}`}>
      <div className="flex items-center gap-2 text-xs">
        <SimBadge />
        {!compact && <span className="text-muted">{t.demo.title}</span>}
      </div>
      {step && (
        <Button variant="secondary" disabled={busy || !!blocked} onClick={() => run(step, r.id)}>
          {t.demo.actions[step]}
          {step === "fund" ? ` (${usdc(price)})` : step === "repay" ? ` (${usdc(r.faceAmount)})` : ""}
        </Button>
      )}
      {blocked && <p className="text-sm text-danger">{blocked}</p>}
      {state.phase === "checking" && (
        <p className="text-sm text-muted" role="status">
          {t.demo.sending}
        </p>
      )}
      {state.phase !== "checking" && <TxStatus state={state} onReset={reset} />}
      {!compact && <p className="text-xs text-muted">{t.simulated.demoStep}</p>}
      <p className="text-xs text-muted">{t.demo.cap(capText(s))}</p>
    </div>
  );
}

type LiveStep = "register" | DemoStepName;
const LIVE_STEPS: LiveStep[] = ["register", "confirm", "fund", "repay"];
type LiveState = { step: LiveStep; phase: "pending" | "done" | "error"; hash?: string; message?: string };

/**
 * "Watch a live run" for visitors with no wallet: the team's demo seller registers a small receivable to the demo
 * buyer, then the demo buyer and funder do the rest. Every step is a real Fuji transaction, shown as it happens.
 * Disabled (with a reason) when the server has no DEMO_SELLER_KEY.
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

  return (
    <div className="rounded-card border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center gap-2">
        <SimBadge />
        <h3 className="font-semibold">{t.liveRun.title}</h3>
      </div>
      <p className="mt-2 text-sm text-muted">{t.liveRun.lead}</p>
      <div className="mt-3">
        <Button variant="secondary" disabled={!enabled || running} onClick={run}>
          {running ? t.liveRun.running : t.liveRun.start}
        </Button>
      </div>
      {!enabled && <p className="mt-2 text-xs text-muted">{t.liveRun.disabled}</p>}
      {steps.length > 0 && (
        <ol className="mt-4 space-y-1.5 text-sm" aria-live="polite">
          {LIVE_STEPS.map((step) => {
            const st = steps.find((x) => x.step === step);
            if (!st) return null;
            return (
              <li key={step} className="flex flex-wrap items-center gap-2">
                <span className={st.phase === "done" ? "text-success" : st.phase === "error" ? "text-danger" : "text-muted"}>
                  {st.phase === "done" ? "✓" : st.phase === "error" ? "✕" : "…"}
                </span>
                <span>{t.liveRun.steps[step]}</span>
                {st.hash && (
                  <a className="text-primary underline" href={txUrl(st.hash)} target="_blank" rel="noreferrer">
                    {t.tx.view}
                  </a>
                )}
                {st.message && <span className="w-full text-xs text-danger">{st.message}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {/* After a failed step the invoice link stays, so the run can be finished from the invoice page. */}
      {id && !running && (
        <p className="mt-3 text-sm">
          {steps.length === LIVE_STEPS.length && steps.every((x) => x.phase === "done") ? `${t.liveRun.done(id)} ` : ""}
          <Link className="text-primary underline" href={`/invoice?id=${id}`}>
            {t.liveRun.open} →
          </Link>
        </p>
      )}
      <p className="mt-3 text-xs text-muted">{t.mocks.serverRules(capText(s))}</p>
    </div>
  );
}
