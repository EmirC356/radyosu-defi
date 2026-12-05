import { Page } from "@/components/Page";
import { SellerScreen } from "@/components/screens";
import { t } from "@/i18n";

export default function SellerPage() {
  return (
    <Page split eyebrow={t.seller.eyebrow} title={t.seller.title}>
      <SellerScreen />
    </Page>
  );
}
