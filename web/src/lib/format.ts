import { formatUnits } from "viem";
import { t } from "@/i18n";
import { USDC_DECIMALS, USDC_SYMBOL } from "./config";

const num2 = new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = new Intl.NumberFormat(t.locale, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long", year: "numeric" });

export const usdc = (amount: bigint) => `${num2.format(Number(formatUnits(amount, USDC_DECIMALS)))} ${USDC_SYMBOL}`;
export const percent = (fraction: number) => pct.format(fraction);
export const bpsToPercent = (bps: number) => pct.format(bps / 10_000);
export const dateFromSec = (sec: bigint | number) => date.format(new Date(Number(sec) * 1000));
export const shortAddr = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const shortHash = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

export const daysUntil = (sec: bigint | number) => Math.round((Number(sec) * 1000 - Date.now()) / 86_400_000);

const rate2 = new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 0.0263 → "2,63" (the strings add the % sign in the right place for the language). */
export const ratePct = (fraction: number) => rate2.format(fraction * 100);
