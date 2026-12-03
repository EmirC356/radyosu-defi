"use client";

import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { ReceivableList } from "./Lists";
import { ActionButton, ReceivableRow, useEconomics } from "./Receivable";
import { SellerForm } from "./SellerForm";
import { Notice, SimulatedBadge } from "./ui";
import { FaucetHint, Gate, useOnFuji } from "./Wallet";

export function RolesHint() {
  return <p className="text-xs text-muted">{t.home.roles}</p>;
}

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
      <RolesHint />
    </Gate>
  );
}

/** contracts/INTERFACE.md: the buyer must see the seller's full address before confirming (front-running risk). */
export function SellerCheck({ r }: { r: Receivable }) {
  return (
    <Notice tone="warning">
      <div className="text-xs text-muted">{t.buyer.sellerLabel}</div>
      <div className="break-all font-mono text-sm font-medium">{r.seller}</div>
      <p className="mt-1 text-xs">{t.buyer.checkSeller}</p>
    </Notice>
  );
}

function ConfirmAction({ r }: { r: Receivable }) {
  if (isPastDue(r)) return <p className="text-sm text-muted">{t.buyer.pastDue}</p>;
  return (
    <div className="space-y-3">
      <SellerCheck r={r} />
      <ActionButton r={r} action="confirm" label={t.buyer.confirm} />
    </div>
  );
}

function RepayAction({ r }: { r: Receivable }) {
  return (
    <div className="space-y-2">
      {r.status === Status.Defaulted && <p className="text-sm text-danger">{t.buyer.late}</p>}
      <ActionButton r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />
    </div>
  );
}

export function BuyerScreen() {
  const { address } = useConnection();
  const mine = (r: Receivable) => sameAddress(r.buyer, address);
  return (
    <Gate>
      <SimulatedBadge note={t.simulated.buyer} />
      <ReceivableList
        title={t.buyer.toConfirm}
        empty={t.buyer.toConfirmEmpty}
        filter={(r) => mine(r) && r.status === Status.Registered}
        render={(r) => <ReceivableRow r={r} buyerView action={<ConfirmAction r={r} />} />}
      />
      <ReceivableList
        title={t.buyer.toRepay}
        empty={t.buyer.toRepayEmpty}
        filter={(r) => mine(r) && (r.status === Status.Funded || r.status === Status.Defaulted)}
        render={(r) => <ReceivableRow r={r} buyerView action={<RepayAction r={r} />} />}
      />
      <ReceivableList
        title={t.buyer.done}
        empty={t.buyer.doneEmpty}
        filter={(r) => mine(r) && (r.status === Status.Confirmed || r.status === Status.Repaid)}
        render={(r) => <ReceivableRow r={r} buyerView />}
      />
      <FaucetHint />
      <RolesHint />
    </Gate>
  );
}

function FundAction({ r }: { r: Receivable }) {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const { price } = useEconomics(r);
  if (!onFuji) return <p className="text-sm text-muted">{t.wallet.connectFirst}</p>;
  if (sameAddress(r.seller, address) || sameAddress(r.buyer, address))
    return <p className="text-sm text-muted">{t.investor.ownReceivable}</p>;
  return <ActionButton r={r} action="fund" label={t.investor.fund(usdc(price))} />;
}

export function InvestorScreen() {
  const { address } = useConnection();
  return (
    <Gate needsWallet={false}>
      <Notice tone="warning">{t.investor.risk}</Notice>
      <div className="space-y-2">
        <SimulatedBadge note={t.simulated.kyc} />
        <SimulatedBadge note={t.simulated.usdc} />
      </div>
      <ReceivableList
        title={t.investor.available}
        empty={t.investor.empty}
        filter={(r) => r.status === Status.Confirmed && !isPastDue(r)}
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
      <RolesHint />
    </Gate>
  );
}
