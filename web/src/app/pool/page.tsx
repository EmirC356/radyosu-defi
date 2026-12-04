import { notFound } from "next/navigation";
import { PoolScreen } from "@/components/Pool";
import { Gate } from "@/components/Wallet";
import { H1 } from "@/components/ui";
import { t } from "@/i18n";
import { POOL_ADDRESS } from "@/lib/config";

/** /pool exists only when NEXT_PUBLIC_POOL_ADDRESS is set; otherwise it is a real 404. */
export default function PoolPage() {
  if (!POOL_ADDRESS) notFound();
  return (
    <>
      <H1>{t.pool.title}</H1>
      <Gate needsWallet={false}>
        <PoolScreen />
      </Gate>
    </>
  );
}
