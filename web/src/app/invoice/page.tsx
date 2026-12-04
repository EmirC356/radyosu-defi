import { Suspense } from "react";
import { ReceivableDetail } from "@/components/ReceivableDetail";
import { t } from "@/i18n";

/** Receivable detail: /invoice?id=N (a query param keeps the route static). */
export default function ReceivablePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">{t.common.loading}</p>}>
      <ReceivableDetail />
    </Suspense>
  );
}
