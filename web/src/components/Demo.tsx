"use client";

import { t } from "@/i18n";
import { usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { capText, useDemoStatus, useDemoStep, type DemoStatus, type DemoStepName } from "@/hooks/useDemo";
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

/** Placeholder until the live-run feature is built (item 8). */
export function LiveRun() {
  return null;
}
