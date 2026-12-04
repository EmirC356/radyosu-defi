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

/** Whole days until a timestamp: floor when ahead, negative (at least -1) once it has passed. */
export const daysUntil = (sec: bigint | number) => {
  const x = (Number(sec) * 1000 - Date.now()) / 86_400_000;
  return x >= 0 ? Math.floor(x) : -Math.ceil(-x);
};

/** "10 min", "2 h", "3 days": a duration in seconds, for the grace period. */
export const duration = (sec: bigint | number) => {
  const s = Number(sec);
  if (s < 3600) return `${Math.round(s / 60)}-minute`;
  if (s < 86_400) return `${Math.round(s / 3600)}-hour`;
  return `${Math.round(s / 86_400)}-day`;
};

/** Today's date in Istanbul as YYYY-MM-DD (due dates are end of day, Istanbul time). */
export const todayIstanbul = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
/** YYYY-MM-DD plus n calendar days. */
export const addDaysIso = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const rate2 = new Intl.NumberFormat(t.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** 0.0263 → "2.63" (the strings add the % sign). */
export const ratePct = (fraction: number) => rate2.format(fraction * 100);
