"use client";

import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { usdc } from "@/lib/format";
import { fundPrice, sameAddress, Status } from "@/lib/receivable";
import { ReceivableList } from "./Lists";
import { ActionButton, ReceivableRow } from "./Receivable";
import { SellerForm } from "./SellerForm";
import { Notice, SimulatedBadge } from "./ui";
import { FaucetHint, Gate, useOnFuji } from "./Wallet";

export function SellerScreen() {
  const { address } = useConnection();
  return (
    <Gate>
      <SellerForm />
      <ReceivableList
        title={t.seller.mine}
        empty={t.seller.empty}
        filter={(r) => sameAddress(r.seller, address)}
        render={(r) => <ReceivableRow r={r} />}
      />
    </Gate>
  );
}

export function BuyerScreen() {
  const { address } = useConnection();
  const mine = (r: { buyer: string }) => sameAddress(r.buyer, address);
  return (
    <Gate>
      <SimulatedBadge note={t.simulated.buyer} />
      <ReceivableList
        title={t.buyer.toConfirm}
        empty={t.buyer.toConfirmEmpty}
        filter={(r) => mine(r) && r.status === Status.Registered}
        render={(r) => <ReceivableRow r={r} action={<ActionButton r={r} action="confirm" label={t.buyer.confirm} />} />}
      />
      <ReceivableList
        title={t.buyer.toRepay}
        empty={t.buyer.toRepayEmpty}
        filter={(r) => mine(r) && r.status === Status.Funded}
        render={(r) => <ReceivableRow r={r} action={<ActionButton r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />} />}
      />
      <ReceivableList
        title={t.buyer.done}
        empty={t.buyer.doneEmpty}
        filter={(r) => mine(r) && [Status.Confirmed, Status.Repaid, Status.Defaulted].includes(r.status)}
        render={(r) => <ReceivableRow r={r} />}
      />
      <FaucetHint />
    </Gate>
  );
}

function FundAction({ r }: { r: Parameters<typeof ActionButton>[0]["r"] }) {
  const onFuji = useOnFuji();
  if (!onFuji) return <p className="text-sm text-muted">{t.wallet.connectFirst}</p>;
  return <ActionButton r={r} action="fund" label={t.investor.fund(usdc(fundPrice(r)))} />;
}

export function InvestorScreen() {
  const { address } = useConnection();
  return (
    <Gate needsWallet={false}>
      <Notice tone="warning">{t.investor.risk}</Notice>
      <ReceivableList
        title={t.investor.available}
        empty={t.investor.empty}
        filter={(r) => r.status === Status.Confirmed}
        render={(r) => <ReceivableRow r={r} investorView action={<FundAction r={r} />} />}
      />
      {address && (
        <ReceivableList
          title={t.investor.mine}
          empty={t.investor.mineEmpty}
          filter={(r) => sameAddress(r.investor, address) && r.status >= Status.Funded}
          render={(r) => <ReceivableRow r={r} investorView />}
        />
      )}
      <FaucetHint />
    </Gate>
  );
}
