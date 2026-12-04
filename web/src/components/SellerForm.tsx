"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { bytesToHex, encodePacked, isAddress, keccak256, parseUnits, toEventSelector, type Hex, type TransactionReceipt } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { t } from "@/i18n";
import { marketAbi } from "@/lib/abi";
import { CHAIN, DEMO_BUYER, MARKET_ADDRESS, USDC_DECIMALS } from "@/lib/config";
import { addDaysIso, shortHash, todayIstanbul, usdc } from "@/lib/format";
import { economics, sameAddress } from "@/lib/receivable";
import { saveTx } from "@/lib/txlog";
import { useTx } from "@/hooks/useTx";
import { capText, useDemoStatus } from "@/hooks/useDemo";
import { termsText } from "./Receivable";
import { TxStatus } from "./TxStatus";
import { Button, Card, Field, H2, inputCls } from "./ui";
import { Mocks, useMockText } from "./Mocks";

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
const defaultDue = () => addDaysIso(todayIstanbul(), DEFAULT_TERM_DAYS);

export function SellerForm() {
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

  return (
    <Card>
      <H2>{t.seller.formTitle}</H2>
      <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label={t.seller.amount} error={show("amount")}>
          <input className={inputCls} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={t.seller.dueDate} error={show("dueDate")} help={t.seller.dueHelp}>
          <input className={inputCls} type="date" min={today} value={due} onChange={(e) => setDue(e.target.value)} />
        </Field>
        <Field
          label={t.seller.discount}
          error={show("discount")}
          help={parsed.face && parsed.bps !== null ? `${t.seller.discountHelp(discount, usdc(economics({ faceAmount: parsed.face, discountBps: parsed.bps }, 0).price))}${parsed.dueSec ? ` ${termsText({ faceAmount: parsed.face, discountBps: parsed.bps, dueDate: BigInt(parsed.dueSec) })}.` : ""}` : undefined}
        >
          <input className={inputCls} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} />
        </Field>
        <Field label={t.seller.buyer} error={show("buyer")}>
          <div className="flex gap-2">
            <input className={`${inputCls} font-mono`} placeholder="0x…" value={buyer} onChange={(e) => setBuyer(e.target.value)} />
            {demoBuyer && (
              <Button type="button" variant="secondary" className="shrink-0" onClick={() => setBuyer(demoBuyer)} title={buyerMock}>
                {t.seller.useDemoBuyer}
              </Button>
            )}
          </div>
          {demo?.configured && sameAddress(buyer.trim(), demo.buyer) && (
            <p className={`mt-1 text-xs ${overDemoCap ? "text-danger" : "text-muted"}`}>
              {overDemoCap ? t.demo.overCap(capText(demo)) : t.demo.cap(capText(demo))}
            </p>
          )}
          {demo?.configured && sameAddress(buyer.trim(), demo.buyer) && (
            <div className="mt-2">
              <Mocks keys={["buyerPlayed", "serverRules"]} />
            </div>
          )}
        </Field>

        <div className="space-y-2 sm:col-span-2">
          <span className="text-sm font-medium">{t.seller.invoice}</span>
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={`${inputCls} file:mr-3 file:border-0 file:bg-surface-2 file:px-2 file:py-1`} type="file" aria-label={t.seller.invoiceFile} onChange={(e) => onFile(e.target.files?.[0])} />
            <input className={inputCls} placeholder={t.seller.invoiceNumber} value={invoiceNo} disabled={!!fileHash} onChange={(e) => setInvoiceNo(e.target.value)} />
          </div>
          <p className="text-xs text-muted">{t.seller.invoicePrivacy}</p>
          {(hashing || invoiceHash) && (
            <p className="text-xs">
              {t.seller.hash}: <span className="font-mono">{hashing ? t.seller.hashing : shortHash(invoiceHash!)}</span>
              {fileName && fileHash && <span className="text-muted"> · {fileName}</span>}
            </p>
          )}
          {show("invoice") && <p className="text-xs text-danger">{errors.invoice}</p>}
          {duplicateId && (
            <p className="text-xs text-danger">
              {t.seller.duplicate(duplicateId.toString())}{" "}
              <Link className="underline" href={`/invoice?id=${duplicateId}`}>
                {t.receivable.details} →
              </Link>
            </p>
          )}
          <Mocks keys={["invoiceCheck", "usdcPayout", "testUsdc"]} />
        </div>

        <div className="sm:col-span-2">
          <Button type="submit" disabled={busy || hashing}>
            {t.seller.submit}
          </Button>
          <TxStatus state={state} onReset={reset} />
          {state.phase === "confirmed" && newId !== null && (
            <p className="mt-2 text-sm">
              {t.seller.registeredAs(newId.toString())}{" "}
              <Link className="text-primary underline" href={`/invoice?id=${newId}`}>
                {t.receivable.details} →
              </Link>
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
