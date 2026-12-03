import { BuyerScreen } from "@/components/screens";
import { H1 } from "@/components/ui";
import { t } from "@/i18n";

export default function BuyerPage() {
  return (
    <>
      <H1>{t.buyer.title}</H1>
      <BuyerScreen />
    </>
  );
}
