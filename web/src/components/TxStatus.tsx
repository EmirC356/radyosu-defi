"use client";

import { t } from "@/i18n";
import { txUrl } from "@/lib/config";
import { usdc } from "@/lib/format";
import type { TxState } from "@/hooks/useTx";
import { Button } from "./ui";
import { FaucetHint } from "./Wallet";

function TxLink({ hash }: { hash?: string }) {
  if (!hash) return null;
  return (
    <a className="text-primary underline" href={txUrl(hash)} target="_blank" rel="noreferrer">
      {t.tx.view}
    </a>
  );
}

function Spinner() {
  return <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />;
}

/** Friendly text for every state of a guided transaction. */
export function TxStatus({ state, onReset }: { state: TxState; onReset?: () => void }) {
  const { phase, approveAmount, approveHash, hash, message } = state;
  if (phase === "idle") return null;

  const twoStep = approveAmount !== undefined && approveAmount > 0n;
  const line = (cls: string, body: React.ReactNode) => (
    <div className={`flex flex-wrap items-center gap-2 text-sm ${cls}`}>{body}</div>
  );

  return (
    <div className="mt-3 space-y-1.5 rounded-card bg-surface-2 px-3 py-2.5" role="status" aria-live="polite">
      {twoStep && (phase === "checking" || phase === "approve-wallet") && <p className="text-xs text-muted">{t.tx.twoSteps}</p>}
      {phase === "checking" && line("text-muted", <><Spinner /> {t.tx.checking}</>)}

      {twoStep && ["approve-wallet", "approve-pending"].includes(phase) &&
        line("", <><Spinner /> {t.tx.approve(usdc(approveAmount!))}: {phase === "approve-wallet" ? t.tx.wallet : t.tx.pending} <TxLink hash={approveHash} /></>)}
      {twoStep && approveHash && !["approve-wallet", "approve-pending"].includes(phase) &&
        line("text-success", <>✓ {t.tx.approve(usdc(approveAmount!))} <TxLink hash={approveHash} /></>)}

      {phase === "wallet" && line("", <><Spinner /> {twoStep ? `${t.tx.action}: ` : ""}{t.tx.wallet}</>)}
      {phase === "pending" && line("", <><Spinner /> {t.tx.pending} <TxLink hash={hash} /></>)}
      {phase === "confirmed" && line("text-success", <>✓ {t.tx.confirmed} <TxLink hash={hash} /></>)}
      {phase === "rejected" && line("text-warning", t.tx.rejected)}
      {phase === "reverted" && line("text-danger", <>{t.tx.reverted} <TxLink hash={hash} /></>)}
      {phase === "would-revert" && line("text-danger", <>{t.tx.wouldRevert} <span className="font-mono text-xs">{message}</span></>)}
      {phase === "insufficient" && (
        <div className="space-y-1 text-sm text-danger">
          <p>{message}</p>
          <FaucetHint />
        </div>
      )}
      {phase === "error" && line("text-danger", `${t.tx.failed} ${message}`)}

      {onReset && ["rejected", "reverted", "would-revert", "insufficient", "error", "confirmed"].includes(phase) && (
        <Button variant="ghost" onClick={onReset} className="text-xs">
          {phase === "confirmed" ? t.tx.dismiss : t.tx.retry}
        </Button>
      )}
    </div>
  );
}
