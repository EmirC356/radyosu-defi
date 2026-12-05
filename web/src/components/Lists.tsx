"use client";

import { useState, type ReactNode } from "react";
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
  limit,
  keep,
  after,
}: {
  title?: string;
  empty: string;
  filter: (r: Receivable) => boolean;
  render: (r: Receivable) => ReactNode;
  /** Show only the newest `limit` (the last one fading) with "Show all (N)"; one extra row is never worth a cut. */
  limit?: number;
  /** A row that must stay visible (the selected one): the list opens when it would be cut. */
  keep?: (r: Receivable) => boolean;
  /** Under the list (or under the empty note). */
  after?: ReactNode;
}) {
  const q = useReceivables();
  const items = (q.data ?? []).filter(filter).sort((a, b) => Number(b.id - a.id));
  const [all, setAll] = useState(false);
  const cut = limit !== undefined && !all && items.length > limit + 1 && !(keep && items.slice(limit).some(keep));
  const shown = cut ? items.slice(0, limit) : items;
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
        <>
          <p className="rounded-card border border-dashed border-line px-5 py-5 text-[16px] text-muted">{empty}</p>
          {after}
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2.5">
            {shown.map((r, i) => (
              <div key={r.id.toString()} className={cut && i === shown.length - 1 ? "fade-last" : ""}>
                {render(r)}
              </div>
            ))}
          </div>
          {cut && <ShowAll n={items.length} onClick={() => setAll(true)} />}
          {after}
        </>
      )}
    </section>
  );
}

/** "Show all (N)": opens a cut list in place. */
export function ShowAll({ n, onClick }: { n: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="link self-start rounded-[6px] text-[16px] font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20">
      {t.common.showAll(n)}
    </button>
  );
}
