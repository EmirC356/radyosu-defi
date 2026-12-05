"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { bytesToHex, encodePacked, isAddress, keccak256, parseUnits, toEventSelector, type Hex, type TransactionReceipt } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { t } from "@/i18n";
import { marketAbi } from "@/lib/abi";
import { CHAIN, DEMO_BUYER, MARKET_ADDRESS, USDC_DECIMALS } from "@/lib/config";
import { addDaysIso, ratePct, shortHash, todayIstanbul, usdc } from "@/lib/format";
import { discountTerms, economics, sameAddress, showAnnual } from "@/lib/receivable";
import { saveTx } from "@/lib/txlog";
import { useTx } from "@/hooks/useTx";
import { capText, useDemoStatus } from "@/hooks/useDemo";
import { TxStatus, txButton } from "./TxStatus";
import { Button, Card, ErrorText, Field, Icon, inputCls } from "./ui";
import { SimLine, SimMark, useMockText } from "./Mocks";
import { Cell, Col, Split } from "./Page";

const registeredSelector = toEventSelector(marketAbi.find((x) => x.type === "event" && x.name === "Registered")! as never);

/** The new id: first indexed argument of the Registered event in the receipt. */
function idFromReceipt(receipt: TransactionReceipt): bigint | null {
  const logs = receipt.logs.filter((l) => l.address.toLowerCase() === MARKET_ADDRESS?.toLowerCase() && l.topics[1]);
  const log = logs.find((l) => l.topics[0]?.toLowerCase() === registeredSelector.toLowerCase()) ?? logs[0];
  return log?.topics[1] ? BigInt(log.topics[1]) : null;
}

/** SHA-256 of the file, computed in the browser. The file is never uploaded. */
async function hashFile(file: File): Promise<Hex> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return bytesToHex(new Uint8Array(digest));
}

/** Invoice numbers are only unique per issuer, so the seller's address is part of the hash. */
const hashNumber = (seller: `0x${string}`, n: string): Hex =>
  keccak256(encodePacked(["address", "string"], [seller, n.trim().toUpperCase()]));

/** Form defaults: 20 USDC, due in 90 days (calendar days, Istanbul), 2.5% discount. */
const DEFAULT_AMOUNT = "20";
const DEFAULT_TERM_DAYS = 90;
const DEFAULT_DISCOUNT = "2.5";
/** Discount presets (%). Any other value in the contract's range stays reachable through "Other". */
const PRESETS = ["1", "2", "2.5", "3", "5"];
/** Only used to compute a preset's rate before an amount is entered; never shown. */
const NOMINAL_FACE = 10n ** 12n;
const defaultDue = () => addDaysIso(todayIstanbul(), DEFAULT_TERM_DAYS);

/**
 * The exporter's one card: amount → discount presets → "You receive today" → due date + invoice number → buyer →
 * invoice file → Register. `children` (the "My invoices" list) render between the card and the SIMULATED box.
 */
export function SellerForm({ children }: { children?: ReactNode }) {
  const { address } = useConnection();
  const { state, run, reset, busy } = useTx();

  const [today] = useState(todayIstanbul);
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [due, setDue] = useState(defaultDue);
  const [buyer, setBuyer] = useState("");
  const [discount, setDiscount] = useState(DEFAULT_DISCOUNT);
  const [invoiceNo, setInvoiceNo] = useState("");
  const [fileHash, setFileHash] = useState<Hex | null>(null);
  const [fileName, setFileName] = useState("");
  const [hashing, setHashing] = useState(false);
  const [tried, setTried] = useState(false);
  const [newId, setNewId] = useState<bigint | null>(null);
  const [other, setOther] = useState(false);

  const invoiceHash = fileHash ?? (invoiceNo.trim() && address ? hashNumber(address, invoiceNo) : null);
  const demo = useDemoStatus().data;
  const demoBuyer = demo?.configured ? demo.buyer : DEMO_BUYER;
  const buyerMock = useMockText("buyerPlayed");

  const parsed = useMemo(() => {
    let face: bigint | null = null;
    try {
      face = parseUnits(amount.replace(",", ".").trim() as `${number}`, USDC_DECIMALS);
    } catch {
      face = null;
    }
    // Due at the end of that day, Istanbul time; today or later.
    const dueSec = due && due >= today ? Math.floor(new Date(`${due}T23:59:59+03:00`).getTime() / 1000) : NaN;
    const pct = Number(discount.replace(",", "."));
    const bps = Math.round(pct * 100);
    return {
      face: face && face > 0n ? face : null,
      dueSec: Number.isFinite(dueSec) ? dueSec : null,
      bps: Number.isFinite(pct) && bps >= 1 && bps <= 5000 ? bps : null,
      buyerOk: isAddress(buyer.trim()),
      buyerIsMe: sameAddress(buyer.trim(), address),
    };
  }, [amount, due, discount, buyer, today, address]);

  const errors = {
    amount: !parsed.face ? t.seller.errors.amount : undefined,
    dueDate: !parsed.dueSec ? t.seller.errors.dueDate : undefined,
    buyer: !parsed.buyerOk ? t.seller.errors.buyer : parsed.buyerIsMe ? t.seller.buyerNotSelf : undefined,
    discount: parsed.bps === null ? t.seller.errors.discount : undefined,
    invoice: !invoiceHash ? t.seller.errors.invoice : undefined,
  };
  // Duplicate check before sending. The contract dedups per seller: idOfHash(seller, hash) is 0
  // unless this wallet already registered this invoice (another seller's copy never blocks it).
  const existing = useReadContract({
    address: MARKET_ADDRESS!,
    abi: marketAbi,
    functionName: "idOfHash",
    args: invoiceHash && address ? [address, invoiceHash] : undefined,
    chainId: CHAIN.id,
    query: { enabled: !!invoiceHash && !!address && !!MARKET_ADDRESS },
  });
  const duplicateId = existing.data && existing.data > 0n && state.phase !== "confirmed" ? existing.data : null;
  // The demo buyer only processes receivables up to the cap (server-enforced), so stop before registering one it would refuse.
  const overDemoCap =
    !!demo?.configured && sameAddress(buyer.trim(), demo.buyer) && !!parsed.face && parsed.face > BigInt(demo.capUsdc);
  const valid = !Object.values(errors).some(Boolean) && !duplicateId && !overDemoCap;

  async function onFile(f: File | undefined) {
    setFileHash(null);
    setFileName(f?.name ?? "");
    if (!f) return;
    setHashing(true);
    try {
      setFileHash(await hashFile(f));
    } finally {
      setHashing(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid || !invoiceHash) return;
    setNewId(null);
    run({
      call: {
        functionName: "register",
        args: [invoiceHash, buyer.trim() as `0x${string}`, parsed.face!, BigInt(parsed.dueSec!), parsed.bps!],
      },
      onConfirmed: (receipt) => {
        const id = idFromReceipt(receipt);
        if (id !== null) {
          saveTx(id, "Registered", receipt.transactionHash);
          setNewId(id);
        }
      },
    });
  }

  const show = (k: keyof typeof errors) => (tried ? errors[k] : undefined);
  const isDemoBuyer = !!demo?.configured && sameAddress(buyer.trim(), demo.buyer);
  const pctNow = Number(discount.replace(",", "."));
  const presetOn = (p: string) => !other && Number(p) === pctNow;
  const otherOn = other || !PRESETS.some((p) => Number(p) === pctNow);
  const terms = (bps: number) =>
    parsed.dueSec ? discountTerms({ faceAmount: parsed.face ?? NOMINAL_FACE, discountBps: bps, dueDate: BigInt(parsed.dueSec) }) : null;
  const now = parsed.bps !== null ? terms(parsed.bps) : null;
  const price = parsed.face && parsed.bps !== null ? economics({ faceAmount: parsed.face, discountBps: parsed.bps }, 0).price : null;
  const b = txButton(state, t.seller.submit);
  const chip = (on: boolean) =>
    `flex min-h-[84px] flex-col items-center justify-center rounded-control border px-1 py-2 text-center transition-colors ${
      on ? "border-primary bg-primary text-primary-fg" : "border-line bg-surface-2 text-ink hover:border-future"
    }`;

  return (
    <>
      <Split>
        <Col>
          <Cell order={1}>
      <Card>
        <form onSubmit={submit} className="flex flex-col gap-[26px]" aria-label={t.seller.formTitle}>
          <Field label={t.seller.amount} error={show("amount")}>
            <span className="flex items-center rounded-control border border-line bg-surface-2 px-[22px] focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
              <input
                className="min-w-0 flex-1 bg-transparent py-4 text-[40px] font-semibold tracking-[-0.03em] tabular-nums text-ink outline-none sm:text-[48px]"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <span className="text-[22px] font-semibold text-ink-2">USDC</span>
            </span>
          </Field>

          <div>
            <p id="discount-label" className="mb-2.5 text-[16px] font-medium text-ink-2">
              {t.seller.discount} <span className="font-normal text-muted">· {t.seller.discountNote}</span>
            </p>
            <div role="group" aria-labelledby="discount-label" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {PRESETS.map((p) => {
                const tm = terms(Math.round(Number(p) * 100));
                return (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={presetOn(p)}
                    className={chip(presetOn(p))}
                    onClick={() => {
                      setOther(false);
                      setDiscount(p);
                    }}
                  >
                    <span className="text-[18px] font-semibold sm:text-[19px]">{p}%</span>
                    <span className="mt-1 text-[13px] font-medium">{tm ? t.seller.days(tm.days) : "–"}</span>
                    {tm && showAnnual(tm.days) && <span className="text-[13px] font-medium">{t.seller.perYear(ratePct(tm.annual))}</span>}
                  </button>
                );
              })}
              <button type="button" aria-pressed={otherOn} className={chip(otherOn)} onClick={() => setOther(true)}>
                <span className="text-[17px] font-semibold">{t.seller.other}</span>
                {otherOn && parsed.bps !== null && <span className="mt-1 text-[13px] font-medium">{discount}%</span>}
              </button>
            </div>
            {otherOn && (
              <div className="mt-3">
                <Field label={t.seller.otherLabel} help={t.seller.otherHelp}>
                  <input className={inputCls} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
                </Field>
              </div>
            )}
            {show("discount") && (
              <div className="mt-2">
                <ErrorText>{errors.discount}</ErrorText>
              </div>
            )}
          </div>

          <div className="rounded-card border border-plum-line bg-plum px-6 py-[22px]" aria-live="polite">
            <p className="text-[16px] text-plum-ink">{t.seller.receive}</p>
            <p key={price?.toString()} className="rise mb-1 mt-1.5 text-[36px] font-[650] tracking-[-0.03em] tabular-nums sm:text-[44px]">
              {price !== null ? (
                <>
                  {usdc(price).replace(/ \S+$/, "")} <span className="text-[22px]">USDC</span>
                </>
              ) : (
                "–"
              )}
            </p>
            {now && (
              <p className="text-[16px] text-plum-muted">
                {showAnnual(now.days) ? t.seller.receiveTerms(now.days, ratePct(now.annual)) : t.receivable.termNoAnnual(now.days)}
              </p>
            )}
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <Field label={t.seller.dueDate} error={show("dueDate")} help={t.seller.dueHelp}>
              <input className={inputCls} type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
            <Field label={t.seller.invoiceNumber}>
              <input
                className={inputCls}
                placeholder={t.seller.invoiceNumberPlaceholder}
                value={invoiceNo}
                disabled={!!fileHash}
                onChange={(e) => setInvoiceNo(e.target.value)}
              />
            </Field>
          </div>

          <Field label={t.seller.buyer} error={show("buyer")} as="div">
            <div className="flex gap-2.5">
              <input
                className={`${inputCls} font-mono text-[16px] sm:text-[17px]`}
                aria-label={t.seller.buyer}
                placeholder={t.seller.buyerPlaceholder}
                value={buyer}
                onChange={(e) => setBuyer(e.target.value)}
              />
              {demoBuyer && (
                <Button type="button" variant="secondary" size="custom" className="h-[58px] shrink-0 rounded-input px-5 text-[16px] font-semibold" onClick={() => setBuyer(demoBuyer)} title={buyerMock}>
                  {t.seller.useDemoBuyer}
                </Button>
              )}
            </div>
            {isDemoBuyer && (overDemoCap ? <ErrorText>{t.demo.overCap(capText(demo))}</ErrorText> : (
              <span className="flex items-start gap-2 text-[14px] leading-relaxed text-muted">
                <SimMark k="serverRules" className="mt-0.5" />
                {t.demo.cap(capText(demo))}
              </span>
            ))}
          </Field>

          <div className="space-y-2.5">
            <label className="flex cursor-pointer items-center gap-4 rounded-control border border-dashed border-future px-5 py-[18px] transition-colors focus-within:border-primary hover:bg-btn-2">
              <Icon name="file" size={28} strokeWidth={1.6} className="text-ink-2" />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[17px] font-semibold">{fileName || t.seller.invoiceFile}</span>
                <span className="text-[15px] leading-snug text-muted">{t.seller.invoiceFileBody}</span>
              </span>
              <input className="sr-only" type="file" aria-label={t.seller.invoiceFile} onChange={(e) => onFile(e.target.files?.[0])} />
            </label>
            {(hashing || invoiceHash) && (
              <p className="text-[14px] text-ink-2">
                {t.seller.hash}: <span className="font-mono">{hashing ? t.seller.hashing : shortHash(invoiceHash!)}</span>
                {fileName && fileHash && <span className="text-muted"> · {fileName}</span>}
              </p>
            )}
            {show("invoice") && <ErrorText>{errors.invoice}</ErrorText>}
            {duplicateId && (
              <ErrorText>
                {t.seller.duplicate(duplicateId.toString())}{" "}
                <Link className="link" href={`/invoice?id=${duplicateId}`}>
                  {t.receivable.details} →
                </Link>
              </ErrorText>
            )}
          </div>

          <div>
            <Button type="submit" variant={busy ? b.variant : "primary"} disabled={busy || hashing}>
              {b.content}
            </Button>
            <TxStatus state={state} onReset={reset} />
            {state.phase === "confirmed" && newId !== null && (
              <p className="mt-3 text-[17px]">
                {t.seller.registeredAs(newId.toString())}{" "}
                <Link className="link font-semibold" href={`/invoice?id=${newId}`}>
                  {t.receivable.details} →
                </Link>
              </p>
            )}
          </div>
        </form>
      </Card>
          </Cell>
        </Col>
        <Col>
          <Cell order={2}>{children}</Cell>
        </Col>
      </Split>
      <SimLine
        summary={t.simulated.here.seller + (isDemoBuyer ? t.simulated.here.sellerDemo : "")}
        keys={isDemoBuyer ? ["invoiceCheck", "usdcPayout", "testUsdc", "buyerPlayed", "serverRules"] : ["invoiceCheck", "usdcPayout", "testUsdc"]}
        note={t.simulated.roles}
      />
    </>
  );
}
