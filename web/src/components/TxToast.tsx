"use client";

import { useEffect, useSyncExternalStore } from "react";
import { t } from "@/i18n";
import { Icon } from "./ui";
import { TxLink, TxResult } from "./TxStatus";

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
    <div className="fixed bottom-4 right-4 z-50 w-[min(360px,calc(100vw-2rem))] shadow-[0_12px_40px_rgba(0,0,0,.5)]">
      <div className="relative">
        <TxResult tone="ok" title={t.tx.confirmed}>
          <TxLink hash={toast.hash} />
        </TxResult>
        <button className="absolute right-3 top-3 rounded-[8px] p-1 text-muted hover:text-ink" onClick={clear} aria-label={t.tx.dismiss}>
          <Icon name="x" size={20} strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
