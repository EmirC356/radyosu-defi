"use client";

import Link from "next/link";
import { useState } from "react";
import { toHex } from "viem";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS } from "@/lib/config";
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
  const { address } = useConnection();
  const mounted = useMounted();
  const onFuji = useOnFuji();
  const [country, setCountry] = useState("");
  const [sector, setSector] = useState("");
  const list = useTx();
  const remove = useTx();
  if (!LISTINGS_ADDRESS) return null;

  const l = listing.data;
  const party = mounted && (sameAddress(address, r.seller) || sameAddress(address, r.buyer));
  const listable = (r.status === Status.Registered || r.status === Status.Confirmed) && !isPastDue(r);
  // Only once the listing state is known: a failed read must not offer "List" for an invoice that is already listed.
  const canAct = party && onFuji && listing.isSuccess;
  const listLabel = t.listing.list;
  const removeLabel = t.listing.remove;

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-[20px] font-semibold sm:text-[22px]">{t.listing.title}</h2>
      {listing.isPending ? (
        <p className="text-[16px] text-muted">{t.common.loading}</p>
      ) : listing.isError ? (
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

      {canAct && !l && listable && (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!country || !sector) return;
            list.run({ call: { to: "listings", functionName: "publish", args: [r.id, toHex(country, { size: 2 }), Number(sector)] } });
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
            {(() => {
              const b = txButton(list.state, listLabel);
              return (
                <Button type="submit" variant={list.busy ? b.variant : "primary"} size="lg" disabled={list.busy || !country || !sector}>
                  {b.content}
                </Button>
              );
            })()}
            <TxStatus state={list.state} onReset={list.reset} label={listLabel} />
          </div>
        </form>
      )}

      {canAct && l && (
        <div>
          {(() => {
            const b = txButton(remove.state, removeLabel);
            return (
              <Button
                variant={remove.busy ? b.variant : "secondary"}
                size="lg"
                disabled={remove.busy}
                onClick={() => remove.run({ call: { to: "listings", functionName: "unpublish", args: [r.id] } })}
              >
                {b.content}
              </Button>
            );
          })()}
          <TxStatus state={remove.state} onReset={remove.reset} label={removeLabel} />
        </div>
      )}

      {listing.isSuccess && mounted && !party && !l && listable && <p className="text-[15px] text-muted">{t.listing.onlyParties}</p>}
      {party && !l && !listable && <p className="text-[15px] text-muted">{t.listing.notListable}</p>}
      <p className="text-[15px] leading-relaxed text-muted">{t.listing.note}</p>
    </Card>
  );
}
