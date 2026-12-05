import { notFound } from "next/navigation";
import { MarketplaceScreen } from "@/components/Marketplace";
import { Page } from "@/components/Page";
import { Gate } from "@/components/Wallet";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS, MARKET_ADDRESS } from "@/lib/config";

/** /marketplace exists only when NEXT_PUBLIC_LISTINGS_ADDRESS is set; otherwise it is a real 404. */
export default function MarketplacePage() {
  if (!LISTINGS_ADDRESS) notFound();
  // The MCP note shows only when /api/mcp answers: the same test as the route (marketplace on and MCP_ENABLED=1).
  const mcp = !!MARKET_ADDRESS && process.env.MCP_ENABLED === "1";
  return (
    <Page eyebrow={t.marketplace.eyebrow} title={t.marketplace.title} lead={t.marketplace.lead} table>
      <Gate needsWallet={false}>
        <MarketplaceScreen mcp={mcp} />
      </Gate>
    </Page>
  );
}
