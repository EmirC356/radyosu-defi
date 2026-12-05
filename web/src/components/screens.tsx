"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS } from "@/lib/config";
import { buildRows } from "@/lib/listings";
import { dateFromSec, percent, bpsToPercent, timeUntil, usdc } from "@/lib/format";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { useMarketplace } from "@/hooks/useListings";
import { useIsFunder, useReceivables } from "@/hooks/useReceivables";
import { ReceivableList } from "./Lists";
import { Cell, Col, Split } from "./Page";
import { ActionButton, InvoiceRow, StatusPill, useEconomics } from "./Receivable";
import { SellerForm } from "./SellerForm";
import { BigAmount, Card, Dl, Icon, Notice, Pill, Skel } from "./ui";
import { SimLine, SimMark } from "./Mocks";
import { ConnectButtons, FaucetHint, Gate, useMounted, useOnFuji } from "./Wallet";

export function RolesHint() {
  return <p className="text-[15px] leading-relaxed text-muted">{t.home.roles}</p>;
}

/** Seller's recourse: after a default the seller may repay the funder (contract allows it only from Defaulted). */
export function RecourseAction({ r }: { r: Receivable }) {
  return (
    <div className="space-y-3">
      <Notice tone="danger" title={t.pill.byStatus[Status.Defaulted]}>
        {t.seller.recourseInfo}
      </Notice>
      <ActionButton r={r} action="repay" label={t.seller.recourse(usdc(r.faceAmount))} />
    </div>
  );
}

export function SellerScreen() {
  const { address } = useConnection();
  return (
    <Gate gated={<SimLine summary={t.simulated.here.seller} keys={["invoiceCheck", "usdcPayout", "testUsdc"]} note={t.simulated.roles} />}>
      <SellerForm>
        <ReceivableList
          title={t.seller.mine}
          empty={t.seller.empty}
          filter={(r) => sameAddress(r.seller, address)}
          render={(r) => <InvoiceRow r={r} />}
        />
      </SellerForm>
    </Gate>
  );
}

/** contracts/INTERFACE.md: the buyer must see the seller's full address before confirming (front-running risk). */
export function SellerCheck({ r }: { r: Receivable }) {
  return (
    <Notice tone="warning" title={t.buyer.checkTitle}>
      <div className="text-[14px] text-muted">{t.buyer.sellerLabel}</div>
      <div className="break-all font-mono text-[15px] font-medium text-ink">{r.seller}</div>
      <p className="mt-1.5 text-[15px]">{t.buyer.checkSeller}</p>
    </Notice>
  );
}

/** Card header: "Invoice #N" and a pill. */
function CardHead({ r, pill }: { r: Receivable; pill: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <span className="text-[17px] text-ink-2">{t.receivable.title(r.id.toString())}</span>
      {pill}
    </div>
  );
}

const dueValue = (r: Receivable) => dateFromSec(r.dueDate);
const dueSub = (r: Receivable) => t.receivable.timeLeft(timeUntil(r.dueDate));

function ConfirmCard({ r }: { r: Receivable }) {
  return (
    <Card className="rise flex flex-col gap-[22px]">
      <CardHead r={r} pill={isPastDue(r) ? <StatusPill r={r} /> : <Pill tone="wait">{t.buyer.needsConfirm}</Pill>} />
      <div>
        <p className="mb-1.5 text-[16px] text-ink-2">{t.buyer.youOwe}</p>
        <BigAmount value={usdc(r.faceAmount).replace(/ \S+$/, "")} />
      </div>
      <Dl items={[{ label: t.receivable.due, value: dueValue(r), sub: dueSub(r) }]} />
      {isPastDue(r) ? (
        <p className="text-[16px] text-muted">{t.buyer.pastDue}</p>
      ) : (
        <>
          <SellerCheck r={r} />
          <ActionButton r={r} action="confirm" label={t.buyer.confirm} />
        </>
      )}
    </Card>
  );
}

function PayCard({ r }: { r: Receivable }) {
  return (
    <Card className="rise flex flex-col gap-[22px]">
      <CardHead r={r} pill={<StatusPill r={r} />} />
      <div>
        <p className="mb-1.5 text-[16px] text-ink-2">{t.buyer.payAtMaturity}</p>
        <BigAmount value={usdc(r.faceAmount).replace(/ \S+$/, "")} />
      </div>
      <Dl
        items={[
          { label: t.buyer.goesTo, value: t.buyer.goesToValue },
          { label: t.receivable.due, value: dueValue(r), sub: dueSub(r) },
        ]}
      />
      {r.status === Status.Defaulted && (
        <Notice tone="danger" title={t.pill.byStatus[Status.Defaulted]}>
          {t.buyer.late}
        </Notice>
      )}
      <p className="text-[16px] text-muted">{t.buyer.twoPrompts}</p>
      <ActionButton r={r} action="repay" label={t.buyer.repay(usdc(r.faceAmount))} />
    </Card>
  );
}

type BuyerTab = "confirm" | "pay" | "other";
const buyerTabs: Record<BuyerTab, (r: Receivable) => boolean> = {
  confirm: (r) => r.status === Status.Registered,
  pay: (r) => r.status === Status.Funded || r.status === Status.Defaulted,
  other: (r) => r.status === Status.Confirmed || r.status === Status.Repaid,
};

export function BuyerScreen() {
  const { address } = useConnection();
  const all = useReceivables();
  const [tab, setTab] = useState<BuyerTab>("confirm");
  const mine = (r: Receivable) => sameAddress(r.buyer, address);
  const count = (k: BuyerTab) => (all.data ?? []).filter((r) => mine(r) && buyerTabs[k](r)).length;
  const sim = <SimLine summary={t.simulated.here.buyer} keys={["buyerPlayed", "testUsdc"]} note={t.simulated.roles} />;
  return (
    <Gate gated={sim}>
      <div role="tablist" aria-label={t.buyer.tabsLabel} className="grid grid-cols-3 gap-1 rounded-control border border-line bg-surface-2 p-1">
        {(Object.keys(buyerTabs) as BuyerTab[]).map((k) => (
          <button
            key={k}
            role="tab"
            id={`tab-${k}`}
            aria-selected={tab === k}
            aria-controls={`panel-${k}`}
            onClick={() => setTab(k)}
            className={`flex h-[50px] items-center justify-center gap-2 rounded-[7px] text-[16px] font-semibold transition-colors sm:text-[17px] ${
              tab === k ? "bg-line text-ink" : "text-muted hover:text-ink"
            }`}
          >
            {t.buyer.tabs[k]}
            {all.data && <span className="rounded-full bg-neutral px-2 text-[13px] tabular-nums">{count(k)}</span>}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "confirm" && (
          <ReceivableList empty={t.buyer.toConfirmEmpty} filter={(r) => mine(r) && buyerTabs.confirm(r)} render={(r) => <ConfirmCard r={r} />} />
        )}
        {tab === "pay" && <ReceivableList empty={t.buyer.toRepayEmpty} filter={(r) => mine(r) && buyerTabs.pay(r)} render={(r) => <PayCard r={r} />} />}
        {tab === "other" && <ReceivableList empty={t.buyer.otherEmpty} filter={(r) => mine(r) && buyerTabs.other(r)} render={(r) => <InvoiceRow r={r} />} />}
      </div>
      <FaucetHint />
      {sim}
    </Gate>
  );
}

function FundAction({ r }: { r: Receivable }) {
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const mounted = useMounted();
  const { price } = useEconomics(r);
  const funder = useIsFunder(address);
  if (!mounted) return null;
  if (!address)
    return (
      <div className="space-y-3">
        <p className="text-[16px] text-ink-2">{t.wallet.connectFirst}</p>
        <ConnectButtons block />
      </div>
    );
  if (!onFuji) return null; // the wrong-network card sits under the header
  if (sameAddress(r.seller, address) || sameAddress(r.buyer, address)) return <Notice title={t.receivable.wrongRole(t.receivable.roles.funder)}>{t.investor.ownReceivable}</Notice>;
  if (funder.data !== true) return null;
  return <ActionButton r={r} action="fund" label={t.investor.fund(usdc(price))} />;
}

/** The red lock card for a wallet that is not on the funder allowlist. */
function NotApprovedCard() {
  return (
    <Card tone="danger" className="flex flex-col gap-4">
      <p className="flex items-center gap-2.5 text-[15px] font-semibold text-danger">
        <Icon name="lock" size={22} strokeWidth={2} />
        {t.investor.notApprovedTag}
      </p>
      <h2 className="text-[22px] font-semibold sm:text-[24px]">{t.investor.notApprovedTitle}</h2>
      <p className="text-[17px] leading-relaxed text-ink-2">{t.investor.notApprovedBody}</p>
    </Card>
  );
}

/** One card for the selected invoice: what the funder pays, gets back and earns, then the Fund button. */
export function FundCard({ r }: { r: Receivable }) {
  const e = useEconomics(r);
  return (
    <Card tone="default" className="rise flex flex-col gap-[22px]" key={r.id.toString()}>
      <div>
        <p className="mb-1.5 text-[16px] text-ink-2">{t.investor.payToday(r.id.toString())}</p>
        <BigAmount value={usdc(e.price).replace(/ \S+$/, "")} />
      </div>
      <Dl
        items={[
          { label: t.investor.atMaturity, value: usdc(r.faceAmount) },
          { label: t.investor.feeLabel(String(e.feeBps / 100)), value: e.loaded ? `−${usdc(e.fee)}` : <Skel /> },
          {
            label: t.investor.net,
            value: e.loaded ? (
              <span className="text-success">
                +{usdc(e.profit)}
                {e.annual !== null ? ` · ${t.investor.perYear(percent(e.annual))}` : ""}
              </span>
            ) : (
              <Skel ch={12} />
            ),
          },
        ]}
      />
      <p className="text-[16px] leading-relaxed text-muted">{t.investor.riskNote}</p>
      <FundAction r={r} />
    </Card>
  );
}

/** Marketplace on only: a funder row that is one of the team's sample listings (listed by the market owner's test key) says so. */
function SampleTag({ id }: { id: bigint }) {
  const q = useMarketplace();
  const l = q.data?.listings.get(id.toString());
  if (!LISTINGS_ADDRESS || !l || !sameAddress(l.publishedBy, q.data?.owner)) return null;
  return <SimMark inert label={t.marketplace.sample} />;
}

export function InvestorScreen() {
  const { address } = useConnection();
  // The server never knows the wallet; render the wallet-dependent parts only after hydration.
  const mounted = useMounted();
  const onFuji = useOnFuji();
  const funder = useIsFunder(address);
  const all = useReceivables();
  const [picked, setPicked] = useState<bigint | null>(null);
  const fundable = (r: Receivable) => r.status === Status.Confirmed && !isPastDue(r);
  const list = (all.data ?? []).filter(fundable).sort((a, b) => Number(b.id - a.id));
  const selected = list.find((r) => r.id === picked) ?? list[0];
  const notApproved = mounted && onFuji && funder.data === false;
  // The marketplace's own count of open listings (opt-in, so it is not the number of fundable invoices above).
  const market = useMarketplace().data;
  const listed = market ? buildRows(market).length : null;
  const marketLink = LISTINGS_ADDRESS && (
    <p className="text-[16px]">
      <Link className="link font-semibold" href="/marketplace">
        {t.investor.seeMarketplace(listed)} →
      </Link>
    </p>
  );

  return (
    <Gate needsWallet={false}>
      {mounted && onFuji && funder.data === true && (
        <p className="-mt-2 flex items-center gap-2 text-[15px] text-success">
          <Icon name="checkCircle" size={18} strokeWidth={2} />
          {t.investor.approved}
        </p>
      )}
      <Split>
        <Col>
          <Cell order={1}>
      {mounted && address && (
        <ReceivableList
          title={t.investor.mine}
          empty={t.investor.mineEmpty}
          limit={5}
          filter={(r) => sameAddress(r.investor, address) && r.status >= Status.Funded}
          render={(r) => <InvoiceRow r={r} line={t.investor.rowFunded(r.id.toString(), usdc(r.fundedAmount), dateFromSec(r.dueDate))} />}
        />
      )}
      {notApproved ? (
        <>
          <NotApprovedCard />
          {marketLink}
        </>
      ) : (
        <>
          <ReceivableList
            title={t.investor.openNow}
            empty={t.investor.empty}
            filter={fundable}
            // Without the marketplace this page is the only list of fundable invoices, so it stays whole.
            limit={LISTINGS_ADDRESS ? 3 : undefined}
            keep={(r) => r.id === selected?.id}
            after={marketLink}
            render={(r) => {
              const on = selected?.id === r.id;
              return (
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(r.id)}
                  className={`row-press flex w-full items-center gap-4 rounded-card border-2 px-5 py-5 text-left transition-colors sm:px-[22px] ${
                    on ? "border-primary bg-plum" : "border-line bg-surface hover:border-future"
                  }`}
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-[20px] font-semibold tabular-nums sm:text-[22px]">
                      {usdc(r.faceAmount)} <SampleTag id={r.id} />
                    </span>
                    <span className="text-[15px] text-muted sm:text-[16px]">
                      {t.investor.rowFund(r.id.toString(), bpsToPercent(r.discountBps), dateFromSec(r.dueDate))}
                    </span>
                  </span>
                  <StatusPill r={r} />
                </button>
              );
            }}
          />
        </>
      )}
          </Cell>
        </Col>
        <Col>
          <Cell order={2} className="lg:sticky lg:top-24">{!notApproved && selected && <FundCard r={selected} />}</Cell>
        </Col>
      </Split>
      <FaucetHint />
      <SimLine summary={t.simulated.here.funder + (LISTINGS_ADDRESS ? t.simulated.here.funderListings : "")} keys={LISTINGS_ADDRESS ? ["kyc", "usdcPayout", "testUsdc", "listings"] : ["kyc", "usdcPayout", "testUsdc"]} note={t.simulated.roles} />
    </Gate>
  );
}
