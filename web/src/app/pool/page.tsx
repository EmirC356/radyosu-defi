import { notFound } from "next/navigation";
import { Page } from "@/components/Page";
import { PoolScreen } from "@/components/Pool";
import { Gate } from "@/components/Wallet";
import { t } from "@/i18n";
import { POOL_ADDRESS } from "@/lib/config";

/** /pool exists only when NEXT_PUBLIC_POOL_ADDRESS is set; otherwise it is a real 404. */
export default function PoolPage() {
  if (!POOL_ADDRESS) notFound();
  return (
    <Page eyebrow={t.pool.eyebrow} title={t.pool.title} lead={t.pool.lead} wide>
      <Gate needsWallet={false}>
        <PoolScreen />
      </Gate>
    </Page>
  );
}
