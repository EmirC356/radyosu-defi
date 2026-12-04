import { InvestorScreen } from "@/components/screens";
import { H1 } from "@/components/ui";
import { t } from "@/i18n";

export default function FunderPage() {
  return (
    <>
      <H1>{t.investor.title}</H1>
      <p className="max-w-3xl text-sm text-muted">
        {t.investor.partner} {t.investor.lead}
      </p>
      <InvestorScreen />
    </>
  );
}
