import { notFound } from "next/navigation";
import { MarketplaceScreen } from "@/components/Marketplace";
import { Page } from "@/components/Page";
import { Gate } from "@/components/Wallet";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS } from "@/lib/config";

/** /marketplace exists only when NEXT_PUBLIC_LISTINGS_ADDRESS is set; otherwise it is a real 404. */
export default function MarketplacePage() {
  if (!LISTINGS_ADDRESS) notFound();
  return (
    <Page eyebrow={t.marketplace.eyebrow} title={t.marketplace.title} lead={t.marketplace.lead} table>
      <Gate needsWallet={false}>
        <MarketplaceScreen />
      </Gate>
    </Page>
  );
}
