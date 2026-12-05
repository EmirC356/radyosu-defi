"use client";

import type { ReactNode } from "react";
import { t } from "@/i18n";
import { txUrl } from "@/lib/config";
import { usdc } from "@/lib/format";
import type { TxState } from "@/hooks/useTx";
import { Button, Icon, Spinner, type IconName } from "./ui";
import { FaucetHint } from "./Wallet";

export function TxLink({ hash, short = false }: { hash?: string; short?: boolean }) {
  if (!hash) return null;
  return (
    <a className="link text-[16px]" href={txUrl(hash)} target="_blank" rel="noreferrer">
      {short ? t.receivable.viewTxShort : t.tx.view} ↗
    </a>
  );
}

const ACTIVE = ["checking", "approve-wallet", "approve-pending", "wallet", "pending"];

/**
 * What the action button shows for a transaction state: the label while idle, a coral spinner while the wallet
 * prompt is open, a neutral spinner once it was sent. Use with <Button variant={b.variant} disabled={busy}>.
 */
export function txButton(state: TxState, label: ReactNode): { variant: "primary" | "neutral"; content: ReactNode } {
  const p = state.phase;
  if (p === "checking") return { variant: "primary", content: <><Spinner /> {t.tx.checking}</> };
  if (p === "approve-wallet" || p === "wallet") return { variant: "primary", content: <><Spinner /> {t.tx.wallet}</> };
  if (p === "approve-pending" || p === "pending") return { variant: "neutral", content: <><Spinner /> {t.tx.pending}</> };
  return { variant: "primary", content: label };
}

/** A numbered step dot: done (green check), current (white ring, pulsing), future (dashed). */
function StepDot({ n, state }: { n: number; state: "done" | "current" | "future" }) {
  if (state === "done")
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-success text-primary-fg">
        <Icon name="check" size={14} strokeWidth={3} />
      </span>
    );
  return (
    <span
      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 font-mono text-[14px] font-semibold ${
        state === "current" ? "pulse-ring border-ink" : "border-dashed border-future text-muted"
      }`}
    >
      {n}
    </span>
  );
}

type ResultTone = "ok" | "neutral" | "bad";
const resultTone: Record<ResultTone, { cls: string; icon: IconName; title: string }> = {
  ok: { cls: "border-success-line bg-success-bg", icon: "checkCircle", title: "text-success" },
  neutral: { cls: "border-btn-2-line bg-btn-2", icon: "minus", title: "text-ink" },
  bad: { cls: "border-danger-line bg-danger-bg", icon: "x", title: "text-danger" },
};

/** A result box: icon + a title word + one line. Also used by the toast. */
export function TxResult({ tone, title, children }: { tone: ResultTone; title: string; children?: ReactNode }) {
  const r = resultTone[tone];
  return (
    <div className={`rise flex items-start gap-3.5 rounded-card border p-5 ${r.cls}`}>
      {tone === "ok" ? (
        // Confirmed: a filled green check that pops in once.
        <span className="pop grid h-8 w-8 shrink-0 place-items-center rounded-full bg-success text-primary-fg">
          <Icon name="check" size={18} strokeWidth={3} />
        </span>
      ) : (
        <Icon name={r.icon} size={24} strokeWidth={2} className={r.title} />
      )}
      <div className="flex min-w-0 flex-col gap-1">
        <strong className={`text-[18px] ${r.title}`}>{title}</strong>
        {children && <div className="break-words text-[16px] leading-relaxed text-ink-2">{children}</div>}
      </div>
    </div>
  );
}

/**
 * Every state of a guided transaction. When USDC moves it is two steps (approve, then the transaction), shown as a
 * numbered list; the button itself shows the wallet / waiting state (see txButton). `label` names step 2.
 */
export function TxStatus({ state, onReset, label }: { state: TxState; onReset?: () => void; label?: string }) {
  const { phase, approveAmount, approveHash, hash, message } = state;
  if (phase === "idle") return null;

  const twoStep = approveAmount !== undefined && approveAmount > 0n;
  const approving = phase === "checking" || phase === "approve-wallet" || phase === "approve-pending";
  const approveDone = !!approveHash && !approving && phase !== "insufficient";
  const sending = phase === "wallet" || phase === "pending";

  return (
    <div className="mt-4 space-y-3" role="status" aria-live="polite">
      {twoStep && (ACTIVE.includes(phase) || phase === "confirmed") && (
        <>
          <ol className="flex flex-col gap-3 text-[17px] sm:text-[18px]">
            <li className="flex flex-wrap items-center gap-3">
              <StepDot n={1} state={approveDone ? "done" : approving ? "current" : "future"} />
              <span>{approveDone ? t.tx.approved : t.tx.approve(usdc(approveAmount!))}</span>
              <TxLink hash={approveHash} short />
            </li>
            <li className={`flex flex-wrap items-center gap-3 ${!approveDone ? "text-muted" : ""}`}>
              <StepDot n={2} state={phase === "confirmed" ? "done" : sending ? "current" : "future"} />
              <span>{label ?? t.tx.action}</span>
              {phase === "confirmed" || sending ? <TxLink hash={hash} short /> : null}
            </li>
          </ol>
          {(phase === "checking" || phase === "approve-wallet") && <p className="text-[16px] text-muted">{t.tx.twoSteps}</p>}
        </>
      )}
      {!twoStep && phase === "pending" && <TxLink hash={hash} />}

      {phase === "confirmed" && (
        <TxResult tone="ok" title={t.tx.confirmed}>
          <TxLink hash={hash} />
        </TxResult>
      )}
      {phase === "rejected" && <TxResult tone="neutral" title={t.tx.rejectedTitle}>{t.tx.rejected}</TxResult>}
      {phase === "reverted" && (
        <TxResult tone="bad" title={t.tx.revertedTitle}>
          {t.tx.reverted} <TxLink hash={hash} />
        </TxResult>
      )}
      {phase === "would-revert" && (
        <TxResult tone="bad" title={t.tx.wouldRevertTitle}>
          {t.tx.wouldRevert} {message}
        </TxResult>
      )}
      {phase === "insufficient" && (
        <TxResult tone="bad" title={t.tx.insufficientTitle}>
          <p>{message}</p>
          <FaucetHint />
        </TxResult>
      )}
      {phase === "error" && (
        <TxResult tone="bad" title={t.tx.errorTitle}>
          {message ? `${t.tx.failed} ${message}` : t.tx.failed} {hash && <TxLink hash={hash} />}
        </TxResult>
      )}

      {onReset && ["rejected", "reverted", "would-revert", "insufficient", "error", "confirmed"].includes(phase) && (
        // type="button": inside a form (register, list) a default button would submit it and start the transaction again.
        <Button type="button" variant="secondary" size="sm" onClick={onReset}>
          {phase === "confirmed" ? t.tx.dismiss : t.tx.retry}
        </Button>
      )}
    </div>
  );
}
