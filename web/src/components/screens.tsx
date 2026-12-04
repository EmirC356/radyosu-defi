"use client";

import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { useIsFunder } from "@/hooks/useReceivables";
import { ReceivableList } from "./Lists";
import { ActionButton, ReceivableRow, useEconomics } from "./Receivable";
import { SellerForm } from "./SellerForm";
import { DemoAction } from "./Demo";
import { Notice } from "./ui";
import { Mock, Mocks } from "./Mocks";
import { FaucetHint, Gate, useMounted, useOnFuji } from "./Wallet";

export function RolesHint() {
  return <p className="text-xs text-muted">{t.home.roles}</p>;
}

/** Seller's recourse: after a default the seller may repay the funder (contract allows it only from Defaulted). */
export function RecourseAction({ r }: { r: Receivable }) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-danger">{t.seller.recourseInfo}</p>
      <ActionButton r={r} action="repay" label={t.seller.recourse(usdc(r.faceAmount))} />
    </div>
  );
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
        render={(r) => (
          <ReceivableRow
            r={r}
            action={
              <>
                {r.status === Status.Defaulted && <RecourseAction r={r} />}
                <DemoAction r={r} compact />
              </>
            }
          />
        )}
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
      <Mock k="buyerPlayed" />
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
  const funder = useIsFunder(address);
  if (!onFuji) return <p className="text-sm text-muted">{t.wallet.connectFirst}</p>;
  if (sameAddress(r.seller, address) || sameAddress(r.buyer, address))
    return <p className="text-sm text-muted">{t.investor.ownReceivable}</p>;
  if (funder.data === false) return <p className="text-sm text-muted">{t.investor.notApproved}</p>;
  if (funder.data !== true) return null;
  return <ActionButton r={r} action="fund" label={t.investor.fund(usdc(price))} />;
}

/** Clear allowlist state for the connected wallet. */
export function FunderStatus() {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const funder = useIsFunder(address);
  if (!onFuji || funder.data === undefined) return null;
  return funder.data ? (
    <Notice tone="success">✓ {t.investor.approved}</Notice>
  ) : (
    <Notice tone="danger">
      <p className="font-medium">{t.investor.notApproved}</p>
      <p className="mt-1 text-xs text-muted">{t.investor.notApprovedHint}</p>
    </Notice>
  );
}

export function InvestorScreen() {
  const { address } = useConnection();
  // The server never knows the wallet; render the wallet-dependent list only after hydration.
  const mounted = useMounted();
  return (
    <Gate needsWallet={false}>
      <FunderStatus />
      <Notice tone="warning">{t.investor.risk}</Notice>
      <Mocks keys={["kyc", "usdcPayout", "testUsdc"]} />
      <ReceivableList
        title={t.investor.available}
        empty={t.investor.empty}
        filter={(r) => r.status === Status.Confirmed && !isPastDue(r)}
        render={(r) => <ReceivableRow r={r} investorView action={<FundAction r={r} />} />}
      />
      {mounted && address && (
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
