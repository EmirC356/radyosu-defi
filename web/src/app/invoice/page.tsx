import { Suspense } from "react";
import { Page } from "@/components/Page";
import { ReceivableDetail } from "@/components/ReceivableDetail";
import { t } from "@/i18n";

/** Receivable detail: /invoice?id=N (a query param keeps the route static). */
export default function ReceivablePage() {
  return (
    <Page wide split>
      <Suspense fallback={<p className="text-[16px] text-muted">{t.common.loading}</p>}>
        <ReceivableDetail />
      </Suspense>
    </Page>
  );
}
