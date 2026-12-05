"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useConnection } from "wagmi";
import { t } from "@/i18n";
import { addressUrl, CHAIN, LISTINGS_ADDRESS } from "@/lib/config";
import { applyFilters, buildRows, countryName, DEFAULT_FILTERS, SECTORS, SORT_KEYS, type Filters, type ListingRow, type SortKey } from "@/lib/listings";
import { sameAddress } from "@/lib/receivable";
import { useIsFunder } from "@/hooks/useReceivables";
import { useMarketplace } from "@/hooks/useListings";
import { SimLine, SimMark } from "./Mocks";
import { ShowAll } from "./Lists";
import { FundCard } from "./screens";
import { Card, DetailsBox, H2, Notice, Pill, inputCls } from "./ui";
import { FaucetHint, useMounted, useOnFuji } from "./Wallet";

const dateText = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const num = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));

/** The marketplace: open listings from the registry, filters and sorting, the fund panel, data access, mock 9. */
export function MarketplaceScreen({ mcp = false }: { mcp?: boolean }) {
  const q = useMarketplace();
  const rows = useMemo(() => (q.data ? buildRows(q.data) : []), [q.data]);
  const [f, setF] = useState({ country: "", sector: "", status: "", minAmount: "", maxAmount: "", minTerm: "", maxTerm: "", sort: "listed", order: "desc" });
  const filters: Filters = {
    ...DEFAULT_FILTERS,
    country: f.country || undefined,
    sector: f.sector ? Number(f.sector) : undefined,
    status: (f.status || undefined) as Filters["status"],
    minAmount: num(f.minAmount),
    maxAmount: num(f.maxAmount),
    minTerm: num(f.minTerm),
    maxTerm: num(f.maxTerm),
    sort: f.sort as SortKey,
    order: f.order as "asc" | "desc",
  };
  const shown = applyFilters(rows, filters);
  const [picked, setPicked] = useState<number | null>(null);
  // A pick moves focus to the panel's heading and scrolls it into view: the panel renders after the whole table, so
  // otherwise a screen-reader user hears only "pressed" and a sighted one may not see it open below the fold.
  const [focusReq, setFocusReq] = useState(0);
  const panelHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusReq) return;
    panelHeading.current?.focus({ preventScroll: true });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches; // globals.css: no motion then
    panelHeading.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }, [focusReq]);
  const pick = (id: number) => {
    setPicked(id);
    setFocusReq((n) => n + 1);
  };
  const selected = shown.find((r) => r.id === picked) ?? null;
  // The panel shows only while the picked row is visible. A filter that hides it (or a keystroke on the way to a
  // wider one) keeps the pick, so it comes back with the row; a row that leaves the listings (removed, funded, past
  // due) drops it, so a relisted invoice can't reopen its Fund card unasked. (Adjusting state during render.)
  if (picked !== null && !rows.some((r) => r.id === picked)) setPicked(null);
  // The chosen country stays an option even after its last listing leaves, so the select never shows "Any" while filtering.
  const countries = [...new Set([...rows.map((r) => r.buyerCountry), ...(f.country ? [f.country] : [])])].sort((a, b) => countryName(a).localeCompare(countryName(b)));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const filtered = shown.length !== rows.length;
  const active = [f.country, f.sector, f.status, f.minAmount, f.maxAmount, f.minTerm, f.maxTerm].filter((v) => v.trim() !== "").length;
  // Five rows, the fifth fading, then "Show all (N)". One extra row is not worth a cut, and a selected row is never hidden.
  const [showAll, setShowAll] = useState(false);
  const cut = !showAll && shown.length > 6 && !shown.slice(5).some((r) => r.id === selected?.id);
  const visible = cut ? shown.slice(0, 5) : shown;

  return (
    <>
      <p className="-mt-3 flex items-start gap-2.5 text-[15px] leading-relaxed text-ink-2">
        <SimMark k="listings" className="mt-0.5" />
        <span data-testid="marketplace-disclaimer">{t.marketplace.disclaimer}</span>
      </p>

      <DetailsBox
        summary={
          <>
            {t.marketplace.filtersTitle}
            {active > 0 && <span className="rounded-full bg-neutral px-2.5 py-0.5 text-[13px] font-semibold tabular-nums">{t.marketplace.activeFilters(active)}</span>}
          </>
        }
      >
        <div className="grid grid-cols-1 gap-3 text-ink sm:grid-cols-3 lg:grid-cols-5">
          <Select label={t.marketplace.country} value={f.country} onChange={set("country")}>
            <option value="">{t.marketplace.any}</option>
            {countries.map((c) => (
              <option key={c} value={c}>
                {countryName(c)} ({c})
              </option>
            ))}
          </Select>
          <Select label={t.marketplace.sector} value={f.sector} onChange={set("sector")}>
            <option value="">{t.marketplace.any}</option>
            {Object.entries(SECTORS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
          <Select label={t.marketplace.status} value={f.status} onChange={set("status")}>
            <option value="">{t.marketplace.any}</option>
            <option value="confirmed">{t.marketplace.statusName.confirmed}</option>
            <option value="registered">{t.marketplace.statusName.registered}</option>
          </Select>
          <NumberField label={t.marketplace.minAmount} value={f.minAmount} onChange={set("minAmount")} />
          <NumberField label={t.marketplace.maxAmount} value={f.maxAmount} onChange={set("maxAmount")} />
          <NumberField label={t.marketplace.minTerm} value={f.minTerm} onChange={set("minTerm")} />
          <NumberField label={t.marketplace.maxTerm} value={f.maxTerm} onChange={set("maxTerm")} />
          <Select label={t.marketplace.sort} value={f.sort} onChange={set("sort")}>
            {SORT_KEYS.map((k) => (
              <option key={k} value={k}>
                {t.marketplace.sortBy[k]}
              </option>
            ))}
          </Select>
          <Select label={t.marketplace.orderLabel} value={f.order} onChange={set("order")}>
            <option value="desc">{f.sort === "listed" ? t.marketplace.orderListed.desc : t.marketplace.order.desc}</option>
            <option value="asc">{f.sort === "listed" ? t.marketplace.orderListed.asc : t.marketplace.order.asc}</option>
          </Select>
          <div className="flex items-end">
            <button
              type="button"
              className="link h-[58px] text-[16px]"
              onClick={() => {
                setF({ country: "", sector: "", status: "", minAmount: "", maxAmount: "", minTerm: "", maxTerm: "", sort: "listed", order: "desc" });
              }}
            >
              {t.marketplace.reset}
            </button>
          </div>
        </div>
      </DetailsBox>

      <section aria-labelledby="listings" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <H2 id="listings">{t.marketplace.listTitle}</H2>
          <span className="flex flex-wrap items-baseline gap-x-4 text-[15px] text-muted">
            {/* The legend for the ✱ on the rows: the words stay on screen. */}
            {shown.some((r) => r.teamSample) && (
              <span>
                <SimMark k="listings" label={t.marketplace.sample} /> {t.marketplace.sample}
              </span>
            )}
            {q.data && <span data-testid="listing-count" aria-live="polite">{t.marketplace.count(shown.length, rows.length)}</span>}
          </span>
        </div>
        {q.isError && q.data && <p className="text-[15px] text-muted">{t.marketplace.stale}</p>}
        {q.isPending ? (
          <p className="text-[16px] text-muted">{t.marketplace.loading}</p>
        ) : !q.data ? (
          <Notice tone="danger" title={t.tx.errorTitle}>
            {t.common.error}
          </Notice>
        ) : shown.length === 0 ? (
          <p className="rounded-card border border-dashed border-line px-5 py-5 text-[16px] leading-relaxed text-muted">
            {filtered ? t.marketplace.emptyFiltered : t.marketplace.empty}
          </p>
        ) : (
          <div className="overflow-x-auto rounded-card border border-line">
            <table className="w-full min-w-[900px] border-collapse text-left text-[15px]">
              <thead className="bg-surface-2 text-[14px] text-muted">
                <tr>
                  {Object.values(t.marketplace.cols).map((c) => (
                    <th key={c} scope="col" className="px-3 py-3 font-medium">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((r, i) => (
                  <ListingTr key={r.id} r={r} on={selected?.id === r.id} onPick={() => pick(r.id)} fade={cut && i === visible.length - 1} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cut && <ShowAll n={shown.length} onClick={() => setShowAll(true)} />}
        {shown.length > 0 && !selected && <p className="text-[15px] text-muted">{t.marketplace.pick}</p>}
      </section>

      {selected && q.data && (
        <section aria-labelledby="fund-panel" className="flex flex-col gap-3">
          <h2 id="fund-panel" ref={panelHeading} tabIndex={-1} className="scroll-mt-24 rounded-[10px] text-[20px] font-semibold focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20">
            {t.marketplace.panelTitle(String(selected.id), selected.faceAmount)}
            {selected.teamSample && " "}
            {selected.teamSample && <SimMark k="listings" label={t.marketplace.sample} />}
          </h2>
          <FundPanel row={selected} />
        </section>
      )}

      <DataAccess mcp={mcp} />
      <FaucetHint />
      <SimLine summary={t.marketplace.here} keys={["listings", "kyc", "testUsdc"]} />
    </>
  );
}

function ListingTr({ r, on, onPick, fade = false }: { r: ListingRow; on: boolean; onPick: () => void; fade?: boolean }) {
  return (
    // The whole row picks the invoice (the button in the first cell is there for the keyboard and screen readers).
    <tr onClick={onPick} className={`cursor-pointer border-t border-line transition-colors ${fade ? "fade-last " : ""}${on ? "bg-plum" : "bg-surface hover:bg-surface-2"}`}>
      <td className="px-3 py-3.5">
        <button
          type="button"
          aria-pressed={on}
          onClick={(e) => {
            e.stopPropagation();
            onPick();
          }}
          className="text-left"
        >
          <span className="sr-only">{t.marketplace.selectRow(String(r.id))}: </span>
          <span className="whitespace-nowrap text-[17px] font-semibold tabular-nums">
            {r.faceAmount} USDC{r.teamSample && " "}
            {r.teamSample && <SimMark inert label={t.marketplace.sample} />}
          </span>
        </button>
      </td>
      <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">{t.marketplace.days(r.termDays)}</td>
      <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">
        {r.discountPct.toFixed(2)}%
        <span className="block text-[13px] text-muted">{r.impliedAnnualPct !== null ? t.marketplace.perYear(`${r.impliedAnnualPct.toFixed(1)}%`) : t.marketplace.noAnnual}</span>
      </td>
      <td className="px-3 py-3.5">
        {r.buyerCountryName} <span className="text-muted">({r.buyerCountry})</span>
      </td>
      <td className="px-3 py-3.5">{r.sectorName}</td>
      <td className="px-3 py-3.5">
        <Pill tone={r.status === "confirmed" ? "prog" : "wait"}>{t.marketplace.statusName[r.status]}</Pill>
      </td>
      <td className="whitespace-nowrap px-3 py-3.5 tabular-nums">{dateText(r.listedAt)}</td>
      <td className="whitespace-nowrap px-3 py-3.5">
        <Link className="link" href={r.invoicePath} onClick={(e) => e.stopPropagation()}>
          {t.marketplace.open(String(r.id))} →
        </Link>
      </td>
    </tr>
  );
}

/** The selected listing: the existing Fund card for a confirmed invoice; otherwise why it can't be funded. */
function FundPanel({ row }: { row: ListingRow }) {
  const q = useMarketplace();
  const r = q.data?.receivables.get(String(row.id));
  const { address, isConnected, chainId } = useConnection();
  // The header banner's own test: while a remembered wallet reconnects, address is set but isConnected is not yet.
  const wrongNetwork = isConnected && chainId !== CHAIN.id;
  const mounted = useMounted();
  const onFuji = useOnFuji();
  const funder = useIsFunder(address);
  if (!r) return null;
  if (row.status !== "confirmed") return <Notice title={t.marketplace.statusName.registered}>{t.marketplace.waitingBuyer}</Notice>;
  return (
    <div className="flex flex-col gap-3">
      {/* On another network the fund card shows no button; the header's banner says why, but the pick just scrolled it
          out of view, so the panel says it too. */}
      {mounted && wrongNetwork && (
        <Notice tone="danger" title={t.wallet.wrongNetworkTitle}>
          {t.wallet.wrongNetwork}
        </Notice>
      )}
      {/* The exporter or buyer gets FundAction's "your own receivable" notice instead: their role is the reason. */}
      {mounted && address && onFuji && funder.data === false && !sameAddress(address, r.seller) && !sameAddress(address, r.buyer) && (
        <Notice tone="danger" title={t.investor.notApprovedTag}>
          {t.marketplace.notFunder}
        </Notice>
      )}
      <FundCard r={r} />
    </div>
  );
}

function DataAccess({ mcp }: { mcp: boolean }) {
  const mounted = useMounted();
  const origin = mounted ? window.location.origin : "";
  const examples = [`${origin}/api/marketplace?status=confirmed&sort=rate`, `${origin}/api/marketplace?country=DE&sector=1&minTerm=30`];
  return (
    <section aria-labelledby="data-access" className="flex max-w-[760px] flex-col gap-3">
      <H2 id="data-access">{t.marketplace.dataTitle}</H2>
      <p className="text-[16px] leading-relaxed text-ink-2">{t.marketplace.dataLead}</p>
      <Card className="flex flex-col gap-3">
        <code className="break-all font-mono text-[15px] text-ink">GET {origin}/api/marketplace</code>
        {examples.map((e) => (
          <pre key={e} className="overflow-x-auto rounded-control bg-bg px-4 py-3 font-mono text-[13px] text-ink-2 sm:text-[14px]">
            curl &quot;{e}&quot;
          </pre>
        ))}
        <p className="text-[14px] leading-relaxed text-muted">{t.marketplace.dataParams}</p>
        <a className="link text-[15px]" href={addressUrl(LISTINGS_ADDRESS!)} target="_blank" rel="noreferrer">
          {t.marketplace.registry} ↗
        </a>
      </Card>
      {mcp && (
        <div className="text-[15px] leading-relaxed text-ink-2" data-testid="mcp-note">
          <p>
            <span className="font-semibold text-ink">{t.marketplace.mcpTitle}:</span> <code className="break-all font-mono text-[14px] text-ink">{origin}/api/mcp</code>
          </p>
          <p>{t.marketplace.mcpTools}</p>
          <p>{t.marketplace.mcpLimits}</p>
        </div>
      )}
    </section>
  );
}

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (e: { target: { value: string } }) => void; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="min-h-[1.25em] text-[15px] font-medium text-ink-2">{label}</span>
      <select className={inputCls} value={value} onChange={onChange}>
        {children}
      </select>
    </label>
  );
}

function NumberField({ label, value, onChange }: { label: string; value: string; onChange: (e: { target: { value: string } }) => void }) {
  return (
    <label className="flex min-w-0 flex-col gap-2">
      <span className="text-[15px] font-medium text-ink-2">{label}</span>
      <input className={inputCls} type="number" inputMode="decimal" min={0} value={value} onChange={onChange} />
    </label>
  );
}
