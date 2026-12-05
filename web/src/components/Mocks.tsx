"use client";

import type { ReactNode } from "react";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS } from "@/lib/config";
import { duration } from "@/lib/format";
import { capText, useDemoStatus } from "@/hooks/useDemo";
import { useMarketParams } from "@/hooks/useReceivables";
import { DetailsBox, SimBadge, SimulatedBadge } from "./ui";

/**
 * The eight mocks of PROJE.md / README §13, by key. Each screen shows the ones that apply:
 *   invoiceCheck  home, exporter form, invoice detail
 *   buyerPlayed   home, buyer page, exporter form (buyer field), invoice detail
 *   usdcPayout    home, exporter form, funder page, invoice detail
 *   kyc           home, funder page, pool page
 *   serverRules   home, live run, invoice detail, exporter form when the demo buyer is picked
 *   grace         home, invoice detail
 *   testUsdc      home, exporter form, buyer page, funder page, invoice detail, pool page, footer
 *   adminKey      home
 * Home lists all eight in the open; every other screen has one closed SIMULATED box whose summary names its mocks.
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

export function Mock({ k }: { k: MockKey }) {
  return <SimulatedBadge note={useMockText(k)} />;
}

function MockItem({ k, n }: { k: MockKey; n: number }) {
  return (
    <li className="flex gap-3.5 rounded-[16px] border border-line bg-surface px-5 py-[18px]">
      <span className="font-mono text-[15px] font-semibold text-sim">{n}</span>
      <span className="flex flex-col gap-1">
        <span className="text-[17px] font-semibold sm:text-[18px]">{t.mockTitles[k]}</span>
        <span className="text-[15px] leading-relaxed text-ink-2 sm:text-[16px]">{useMockText(k)}</span>
      </span>
    </li>
  );
}

/** Home: all eight mocks visible without a click, in an amber dashed box. */
export function MocksBox() {
  return (
    <section aria-labelledby="mocks-title" className="rounded-card border border-dashed border-sim bg-sim-bg p-6 sm:p-8">
      <div className="mb-6 flex flex-wrap items-center gap-x-3.5 gap-y-2">
        <SimBadge />
        <h2 id="mocks-title" className="text-[26px] font-semibold tracking-[-0.02em] sm:text-[30px]">
          {t.home.mocksTitle}
        </h2>
        <span className="text-[17px] text-ink-2">{t.simulated.homeLead}</span>
      </div>
      <ol className="grid gap-3 md:grid-cols-2">
        {ALL_MOCKS.map((k, i) => (
          <MockItem key={k} k={k} n={i + 1} />
        ))}
      </ol>
    </section>
  );
}

function MockLi({ k }: { k: MockKey }) {
  return <li>{useMockText(k)}</li>;
}

/**
 * Every other screen: one closed SIMULATED box at the bottom. The summary (badge + the names of this screen's
 * mocks) stays visible; opening it lists the full mock texts.
 */
export function SimDetails({ summary, keys, extra }: { summary: string; keys: MockKey[]; extra?: ReactNode }) {
  return (
    <DetailsBox
      tone="sim"
      summary={
        <>
          <SimBadge />
          <span className="min-w-0">{summary}</span>
        </>
      }
    >
      <ul className="list-disc space-y-2.5 pl-6">
        {keys.map((k) => (
          <MockLi key={k} k={k} />
        ))}
        {extra}
      </ul>
    </DetailsBox>
  );
}
