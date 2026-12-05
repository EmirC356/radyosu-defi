"use client";

import Link from "next/link";
import { useState } from "react";
import { toHex } from "viem";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { CHAIN, LISTINGS_ADDRESS } from "@/lib/config";
import { dateFromSec } from "@/lib/format";
import { COUNTRY_CODES, countryName, SECTORS } from "@/lib/listings";
import { isPastDue, sameAddress, Status, type Receivable } from "@/lib/receivable";
import { useListing } from "@/hooks/useListings";
import { useTx } from "@/hooks/useTx";
import { TxStatus, txButton } from "./TxStatus";
import { Button, Card, inputCls } from "./ui";
import { useMounted, useOnFuji } from "./Wallet";

const countries = [...COUNTRY_CODES].sort((a, b) => countryName(a).localeCompare(countryName(b)));

/**
 * Invoice page, marketplace on only: the listing state, and for the receivable's exporter or buyer the
 * "List on Peshin Marketplace" form (buyer country + sector) or the remove button. The registry enforces who
 * may do it; the page only hides what would revert.
 */
export function ListingControls({ r }: { r: Receivable }) {
  const listing = useListing(LISTINGS_ADDRESS ? r.id : null);
  const { address, isConnected, chainId } = useConnection();
  // The header banner's own test: while a remembered wallet reconnects, address is set but isConnected is not yet.
  const wrongNetwork = isConnected && chainId !== CHAIN.id;
  const mounted = useMounted();
  const onFuji = useOnFuji();
  if (!LISTINGS_ADDRESS) return null;

  const l = listing.data;
  const party = mounted && (sameAddress(address, r.seller) || sameAddress(address, r.buyer));
  const listable = (r.status === Status.Registered || r.status === Status.Confirmed) && !isPastDue(r);
  // Only once the listing state is known: a failed first read must not offer "List" for an invoice that is already
  // listed. A failed refresh keeps the last known state (and the controls), as React Query keeps the data.
  const known = listing.data !== undefined;
  const canAct = party && onFuji && known;

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-[20px] font-semibold sm:text-[22px]">{t.listing.title}</h2>
      {listing.isPending ? (
        <p className="text-[16px] text-muted">{t.common.loading}</p>
      ) : !known ? (
        <p className="text-[16px] text-muted">{t.common.error}</p>
      ) : l ? (
        <p className="text-[16px] text-ink-2">
          {t.listing.listed(
            countryName(l.buyerCountry),
            SECTORS[l.sector] ?? String(l.sector),
            t.listing.roles[sameAddress(l.publishedBy, r.buyer) ? "buyer" : "exporter"],
            dateFromSec(l.publishedAt),
          )}{" "}
          {listable ? (
            <Link className="link" href="/marketplace">
              {t.listing.view} →
            </Link>
          ) : (
            <span className="text-muted">{t.listing.closed}</span>
          )}
        </p>
      ) : (
        <p className="text-[16px] text-ink-2">{t.listing.notListed}</p>
      )}

      {/* Each form owns its transaction state and unmounts when the listing flips, so an old result can't reappear
          next to the other button; the confirmed transaction stays in the toast. */}
      {canAct && !l && listable && <ListForm id={r.id} />}
      {canAct && l && <RemoveButton id={r.id} />}

      {known && mounted && !party && !l && listable && <p className="text-[15px] text-muted">{address ? t.listing.onlyParties : t.listing.connectToList}</p>}
      {known && party && !l && !listable && <p className="text-[15px] text-muted">{t.listing.notListable}</p>}
      {/* A party on another network sees no List or Remove button; say why here, not only in the header's banner. */}
      {known && party && wrongNetwork && (l || listable) && <p className="text-[15px] text-muted">{t.wallet.wrongNetwork}</p>}
      <p className="text-[15px] leading-relaxed text-muted">{t.listing.note}</p>
    </Card>
  );
}

function ListForm({ id }: { id: bigint }) {
  const [country, setCountry] = useState("");
  const [sector, setSector] = useState("");
  const list = useTx();
  const label = t.listing.list;
  const b = txButton(list.state, label);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!country || !sector) return;
        list.run({ call: { to: "listings", functionName: "publish", args: [id, toHex(country, { size: 2 }), Number(sector)] } });
      }}
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-2">
          <span className="text-[15px] font-medium text-ink-2">{t.listing.country}</span>
          <select className={inputCls} value={country} onChange={(e) => setCountry(e.target.value)} required>
            <option value="">{t.listing.choose}</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)} ({c})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2">
          <span className="text-[15px] font-medium text-ink-2">{t.listing.sector}</span>
          <select className={inputCls} value={sector} onChange={(e) => setSector(e.target.value)} required>
            <option value="">{t.listing.choose}</option>
            {Object.entries(SECTORS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div>
        <Button type="submit" variant={list.busy ? b.variant : "primary"} size="lg" disabled={list.busy || !country || !sector}>
          {b.content}
        </Button>
        <TxStatus state={list.state} onReset={list.reset} label={label} />
      </div>
    </form>
  );
}

function RemoveButton({ id }: { id: bigint }) {
  const remove = useTx();
  const label = t.listing.remove;
  const b = txButton(remove.state, label);
  return (
    <div>
      <Button
        variant={remove.busy ? b.variant : "secondary"}
        size="lg"
        disabled={remove.busy}
        onClick={() => remove.run({ call: { to: "listings", functionName: "unpublish", args: [id] } })}
      >
        {b.content}
      </Button>
      <TxStatus state={remove.state} onReset={remove.reset} label={label} />
    </div>
  );
}
