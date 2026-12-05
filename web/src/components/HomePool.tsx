"use client";

import Link from "next/link";
import { t } from "@/i18n";
import { bpsToPercent } from "@/lib/format";
import { POOL_ADDRESS } from "@/lib/config";
import { usePoolState } from "@/hooks/usePool";
import { Skel } from "./ui";

/** Home: the pool leads the story. The caps are read from the pool contract, not written here. */
export function HomePool() {
  const s = usePoolState().data;
  if (!POOL_ADDRESS) return null;
  const caps = [
    [t.poolCheck.capInvoice, s ? t.poolCheck.capOf(bpsToPercent(s.maxInvoiceBps)) : "…"],
    [t.poolCheck.capBuyer, s ? t.poolCheck.capOf(bpsToPercent(s.maxBuyerBps)) : "…"],
    [t.poolCheck.capTenor, s ? t.poolCheck.capDays(String(Math.round(s.maxTenorDays))) : "…"],
  ];
  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[760px] text-[18px] leading-relaxed text-ink-2 sm:text-[19px]">{t.home.poolLead}</p>
      <dl className="grid gap-4 sm:grid-cols-3">
        {caps.map(([k, v]) => (
          <div key={k} className="rounded-card border border-onchain-line bg-onchain px-6 py-5">
            <dt className="text-[15px] text-muted">{k}</dt>
            <dd className="mt-1 text-[22px] font-semibold tabular-nums sm:text-[24px]">{v === "…" ? <Skel /> : v}</dd>
          </div>
        ))}
      </dl>
      <p className="max-w-[760px] text-[17px] leading-relaxed text-muted">{t.home.poolLoss}</p>
      <p className="max-w-[760px] text-[18px] font-semibold leading-relaxed text-ink">{t.home.notManager}</p>
      <p>
        <Link className="link text-[18px] font-semibold" href="/pool">
          {t.home.poolLink} →
        </Link>
      </p>
    </div>
  );
}
