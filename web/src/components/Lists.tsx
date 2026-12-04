"use client";

import type { ReactNode } from "react";
import { t } from "@/i18n";
import type { Receivable } from "@/lib/receivable";
import { useReceivables } from "@/hooks/useReceivables";
import { H2, Notice } from "./ui";

/** Section with a title and a filtered list of receivables (as rows), with loading / error / empty states. */
export function ReceivableList({
  title,
  empty,
  filter,
  render,
}: {
  title?: string;
  empty: string;
  filter: (r: Receivable) => boolean;
  render: (r: Receivable) => ReactNode;
}) {
  const q = useReceivables();
  const items = (q.data ?? []).filter(filter).sort((a, b) => Number(b.id - a.id));
  return (
    <section className="space-y-4">
      {title && <H2>{title}</H2>}
      {q.isPending ? (
        <p className="text-[16px] text-muted">{t.common.loading}</p>
      ) : q.isError ? (
        <Notice tone="danger" title={t.tx.errorTitle}>
          {t.common.error} <span className="font-mono text-[13px]">{(q.error as Error).message.split("\n")[0]}</span>
        </Notice>
      ) : items.length === 0 ? (
        <p className="rounded-[18px] border border-dashed border-line px-5 py-5 text-[16px] text-muted">{empty}</p>
      ) : (
        <div className="flex flex-col gap-2.5">{items.map((r) => <div key={r.id.toString()}>{render(r)}</div>)}</div>
      )}
    </section>
  );
}
