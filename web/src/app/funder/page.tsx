import { Page } from "@/components/Page";
import { InvestorScreen } from "@/components/screens";
import { t } from "@/i18n";

export default function FunderPage() {
  return (
    <Page split eyebrow={t.investor.eyebrow} title={t.investor.title} lead={t.investor.lead2}>
      <InvestorScreen />
    </Page>
  );
}
