"use client";

import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS } from "@/lib/config";
import { duration } from "@/lib/format";
import { capText, useDemoStatus } from "@/hooks/useDemo";
import { useMarketParams } from "@/hooks/useReceivables";
import { Icon } from "./ui";

/**
 * The mocks of PROJE.md / README §13, by key. Each screen marks the ones that apply:
 *   invoiceCheck  home, exporter form, invoice detail
 *   buyerPlayed   home, buyer page, exporter form (buyer field), invoice detail
 *   usdcPayout    home, exporter form, funder page, invoice detail
 *   kyc           home, funder page, pool page
 *   serverRules   home, live run, invoice detail, exporter form when the demo buyer is picked
 *   grace         home, invoice detail
 *   testUsdc      home, exporter form, buyer page, funder page, invoice detail, pool page, footer
 *   adminKey      home
 *   listings      marketplace, funder page (only with the marketplace switched on)
 * A simulated thing carries one amber ✱ (SimMark). Every screen with a simulated part ends with one line
 * (SimLine: "✱ Simulated in this demo: …"). Both open the one panel (MocksPanel, mounted in the layout) that lists
 * every mock, this screen's first. Home lists them all in the open (MocksBox).
 */
export type MockKey = keyof typeof t.mocks;
const ALL_MOCKS: MockKey[] = [
  "invoiceCheck",
  "buyerPlayed",
  "usdcPayout",
  "kyc",
  "serverRules",
  "grace",
  "testUsdc",
  "adminKey",
  // Mock 9 exists only with the marketplace switched on.
  ...(LISTINGS_ADDRESS ? (["listings"] as const) : []),
];

/** The text of one mock, with live values (the demo cap from the server, the grace period from the contract). */
export function useMockText(k: MockKey): string {
  const demo = useDemoStatus().data;
  const params = useMarketParams().data;
  const m = t.mocks[k];
  if (k === "serverRules") return (m as (c: string) => string)(demo?.configured ? capText(demo) : "…");
  if (k === "grace") return (m as (d: string) => string)(params ? duration(params.gracePeriod) : "…");
  return m as string;
}

/* ---------- The one panel ---------- */

const OPEN_EVENT = "peshin:mocks";
type OpenDetail = { keys: MockKey[]; note?: string };

/** Open the panel with these mocks listed first. */
export function openMocks(keys: MockKey[] = [], note?: string) {
  window.dispatchEvent(new CustomEvent<OpenDetail>(OPEN_EVENT, { detail: { keys, note } }));
}

/** What the current screen's SimLine names: a ✱ on that screen opens the panel with the same mocks first. */
let screen: OpenDetail | null = null;

const markCls = "inline-block shrink-0 font-mono text-[1.05em] font-bold leading-none text-sim";

/**
 * The amber ✱ next to a simulated thing. A button that opens the panel; `inert` renders a plain mark with the same
 * tooltip, for places that are already inside a button or a link.
 */
export function SimMark({ k, label, inert = false, className = "" }: { k?: MockKey; label?: string; inert?: boolean; className?: string }) {
  const title = t.simulated.mark(label ?? (k ? t.mockTitles[k] : t.simulated.label));
  if (inert)
    return (
      <span role="img" aria-label={title} title={title} className={`${markCls} ${className}`}>
        ✱
      </span>
    );
  return (
    <button
      type="button"
      aria-label={title}
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        openMocks([...(screen?.keys ?? []), ...(k ? [k] : [])], screen?.note);
      }}
      className={`${markCls} -m-1 cursor-pointer rounded-[6px] p-1 hover:bg-warning-bg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 ${className}`}
    >
      ✱
    </button>
  );
}

/** The quiet line at the bottom of a screen: "✱ Simulated in this demo: <this screen's mocks>. See all →". */
export function SimLine({ summary, keys, note }: { summary: string; keys: MockKey[]; note?: string }) {
  const list = keys.join(",");
  useEffect(() => {
    const mine: OpenDetail = { keys: list.split(",") as MockKey[], note };
    screen = mine;
    return () => {
      if (screen === mine) screen = null;
    };
  }, [list, note]);
  return (
    <p className="text-[15px] leading-relaxed text-muted">
      <button type="button" onClick={() => openMocks(keys, note)} className="group cursor-pointer rounded-[6px] text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20">
        <span aria-hidden className={markCls}>
          ✱
        </span>{" "}
        <span className="font-semibold text-sim">{t.simulated.line}:</span> {summary}.{" "}
        <span className="link whitespace-nowrap group-hover:text-link-hover">{t.simulated.seeAll} →</span>
      </button>
    </p>
  );
}

function PanelItem({ k, n }: { k: MockKey; n: number }) {
  return (
    <li className="flex gap-3.5 border-t border-line py-3.5 first:border-t-0 first:pt-0">
      <span className="w-5 shrink-0 font-mono text-[14px] font-semibold text-sim">{n}</span>
      <span className="flex flex-col gap-1">
        <span className="text-[16px] font-semibold">{t.mockTitles[k]}</span>
        <span className="text-[15px] leading-relaxed text-ink-2">{useMockText(k)}</span>
      </span>
    </li>
  );
}

/** Mounted once in the layout: the list of every mock, opened by any ✱ or SimLine. */
export function MocksPanel() {
  const ref = useRef<HTMLDialogElement>(null);
  // Null until the first open: the list (and its reads of the demo cap and the grace period) renders only then, so
  // the layout starts no query of its own while a page is still hydrating.
  const [detail, setDetail] = useState<OpenDetail | null>(null);
  useEffect(() => {
    const onOpen = (e: Event) => {
      setDetail((e as CustomEvent<OpenDetail>).detail);
      if (!ref.current?.open) ref.current?.showModal();
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  const here = ALL_MOCKS.filter((k) => detail?.keys.includes(k));
  const rest = detail ? ALL_MOCKS.filter((k) => !detail.keys.includes(k)) : [];
  const num = (k: MockKey) => ALL_MOCKS.indexOf(k) + 1;
  return (
    <dialog
      ref={ref}
      aria-labelledby="mocks-panel-title"
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close(); // a click on the backdrop
      }}
      className="m-auto max-h-[85vh] w-[calc(100vw-24px)] max-w-[640px] overflow-y-auto rounded-card border border-warning-line bg-surface p-0 text-ink backdrop:bg-black/70"
    >
      <div className="flex flex-col gap-5 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="mocks-panel-title" className="text-[22px] font-semibold tracking-[-0.02em]">
              <span aria-hidden className={markCls}>
                ✱
              </span>{" "}
              {t.home.mocksTitle}
            </h2>
            <p className="mt-1 text-[15px] text-ink-2">{t.simulated.homeLead}</p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="btn-press shrink-0 rounded-control border border-btn-2-line bg-btn-2 px-3.5 py-2 text-[15px] font-semibold hover:bg-btn-2-hover focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20"
          >
            {t.tx.dismiss}
          </button>
        </div>
        {here.length > 0 && (
          <section className="flex flex-col gap-3">
            <p className="font-mono text-[13px] font-medium uppercase tracking-[0.1em] text-sim">{t.simulated.onThisPage}</p>
            <ol>
              {here.map((k) => (
                <PanelItem key={k} k={k} n={num(k)} />
              ))}
            </ol>
            {detail?.note && <p className="text-[15px] leading-relaxed text-muted">{detail.note}</p>}
          </section>
        )}
        {rest.length > 0 && (
          <section className="flex flex-col gap-3">
            {here.length > 0 && <p className="font-mono text-[13px] font-medium uppercase tracking-[0.1em] text-muted">{t.simulated.elsewhere}</p>}
            <ol>
              {rest.map((k) => (
                <PanelItem key={k} k={k} n={num(k)} />
              ))}
            </ol>
          </section>
        )}
      </div>
    </dialog>
  );
}

/* ---------- Home ---------- */

function MockItem({ k, n }: { k: MockKey; n: number }) {
  return (
    <li>
      <details className="border-t border-line">
        <summary className="flex items-center gap-3.5 py-3.5 text-[17px] font-semibold">
          <span className="w-5 shrink-0 font-mono text-[14px] text-sim">{n}</span>
          <span className="min-w-0 flex-1">{t.mockTitles[k]}</span>
          <Icon name="chevronDown" size={18} className="chev text-muted transition-transform" />
        </summary>
        <p className="pb-4 pl-[34px] text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{useMockText(k)}</p>
      </details>
    </li>
  );
}

/** Home: every mock's title visible without a click, numbered, in two columns; the full text opens in place. */
export function MocksBox() {
  return (
    <section aria-labelledby="mocks-title">
      <div className="mb-5 flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
        <h2 id="mocks-title" className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[28px]">
          <span aria-hidden className={markCls}>
            ✱
          </span>{" "}
          {t.home.mocksTitle}
        </h2>
        <span className="text-[16px] text-ink-2">{t.simulated.homeLead}</span>
      </div>
      <ol className="grid gap-x-10 md:grid-cols-2">
        {ALL_MOCKS.map((k, i) => (
          <MockItem key={k} k={k} n={i + 1} />
        ))}
      </ol>
    </section>
  );
}
