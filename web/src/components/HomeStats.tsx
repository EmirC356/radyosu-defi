"use client";

import { t } from "@/i18n";
import { addressUrl, MARKET_ADDRESS } from "@/lib/config";
import { useReceivables } from "@/hooks/useReceivables";
import { NotDeployed } from "./Wallet";

/** Live count from the contract, or the honest "not deployed" state. */
export function HomeStats() {
  const list = useReceivables();
  if (!MARKET_ADDRESS) return <NotDeployed />;
  return (
    <p className="text-sm text-muted">
      {list.data ? t.home.stats(list.data.length) : list.isError ? t.common.error : t.common.loading}
      {" · "}
      <a className="text-primary underline" href={addressUrl(MARKET_ADDRESS)} target="_blank" rel="noreferrer">
        {t.receivable.explorer}
      </a>
    </p>
  );
}
