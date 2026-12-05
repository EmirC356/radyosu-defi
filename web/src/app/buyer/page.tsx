import { Page } from "@/components/Page";
import { BuyerScreen } from "@/components/screens";
import { t } from "@/i18n";

export default function BuyerPage() {
  return (
    <Page mid eyebrow={t.buyer.eyebrow} title={t.buyer.title}>
      <BuyerScreen />
    </Page>
  );
}
