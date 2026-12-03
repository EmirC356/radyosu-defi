import { SellerScreen } from "@/components/screens";
import { H1 } from "@/components/ui";
import { t } from "@/i18n";

export default function SellerPage() {
  return (
    <>
      <H1>{t.seller.title}</H1>
      <SellerScreen />
    </>
  );
}
