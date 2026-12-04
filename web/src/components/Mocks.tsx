"use client";

import { t } from "@/i18n";
import { duration } from "@/lib/format";
import { capText, useDemoStatus } from "@/hooks/useDemo";
import { useMarketParams } from "@/hooks/useReceivables";
import { SimulatedBadge } from "./ui";

/**
 * The seven mocks of PROJE.md ("Simule edilenler" section), by key. Each screen shows the ones that apply:
 *   invoiceCheck  home, exporter form, invoice detail
 *   buyerPlayed   home, buyer page, exporter form (buyer field), invoice detail
 *   usdcPayout    home, exporter form, funder page, invoice detail
 *   kyc           home, funder page, pool page
 *   serverRules   home, demo panels (exporter list, invoice detail), exporter form when the demo buyer is picked
 *   grace         home, invoice detail
 *   testUsdc      home, exporter form, funder page, invoice detail, pool page, footer
 */
export type MockKey = keyof typeof t.mocks;
const ALL_MOCKS: MockKey[] = ["invoiceCheck", "buyerPlayed", "usdcPayout", "kyc", "serverRules", "grace", "testUsdc"];

/** The text of one mock, with live values (the demo cap from the server, the grace period from the contract). */
export function useMockText(k: MockKey): string {
  const demo = useDemoStatus().data;
  const params = useMarketParams().data;
  const m = t.mocks[k];
  if (k === "serverRules") return (m as (c: string) => string)(demo?.configured ? capText(demo) : "20 USDC");
  if (k === "grace") return (m as (d: string) => string)(params ? duration(params.gracePeriod) : "10-minute");
  return m as string;
}

export function Mock({ k }: { k: MockKey }) {
  return <SimulatedBadge note={useMockText(k)} />;
}

/** The listed mocks; with no `keys`, all seven. */
export function Mocks({ keys = ALL_MOCKS }: { keys?: MockKey[] }) {
  return (
    <div className="space-y-2">
      {keys.map((k) => (
        <Mock key={k} k={k} />
      ))}
    </div>
  );
}
