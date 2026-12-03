"use client";

import { useEffect, useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { txUrl } from "@/lib/config";

/**
 * Last confirmed transaction, shown as a toast. Needed because a confirmed action usually
 * moves the receivable to another list, which unmounts the button that sent it.
 */
type Toast = { hash: string; at: number } | null;
let current: Toast = null;
const listeners = new Set<() => void>();

export function announceTx(hash: string) {
  current = { hash, at: Date.now() };
  listeners.forEach((l) => l());
}

function clear() {
  current = null;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function TxToast() {
  const toast = useSyncExternalStore(subscribe, () => current, () => null);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clear, 20_000);
    return () => clearTimeout(timer);
  }, [toast]);
  if (!toast) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-card border border-success/30 bg-surface px-4 py-3 text-sm shadow-lg" role="status">
      <span className="text-success">✓ {t.tx.confirmed}</span>
      <a className="text-primary underline" href={txUrl(toast.hash)} target="_blank" rel="noreferrer">
        {t.tx.view}
      </a>
      <button className="text-muted hover:text-ink" onClick={clear} aria-label={t.tx.dismiss}>
        ×
      </button>
    </div>
  );
}
