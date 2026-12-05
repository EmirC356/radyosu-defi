import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { t } from "@/i18n";
import { Status } from "@/lib/receivable";

/* ---------- Icons (decorative: every icon sits next to a word) ---------- */

const paths: Record<string, ReactNode> = {
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  ring: (
    <>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="9" />
    </>
  ),
  check: <path d="M5 12.5l4 4 10-10" />,
  checkCircle: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12.5l3 3 5-6" />
    </>
  ),
  x: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </>
  ),
  minus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6M12 16.5v.5" />
    </>
  ),
  warning: (
    <>
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v4M12 17.5v.5" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="6" width="18" height="14" rx="3" />
      <path d="M16 13h2M3 10h18" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5M12 12v6M9 15l3-3 3 3" />
    </>
  ),
  chevronRight: <path d="M9 6l6 6-6 6" />,
  chevronDown: <path d="M6 9l6 6 6-6" />,
};
export type IconName = keyof typeof paths;

export function Icon({ name, size = 16, className = "", strokeWidth = 2.2 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {paths[name]}
    </svg>
  );
}

export function Spinner({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={`spin shrink-0 ${className}`}>
      <path d="M21 12a9 9 0 1 1-9-9" />
    </svg>
  );
}

/** A value that is still loading: a pulsing bar the width of `ch` digits. Screen readers hear "Loading…". */
export function Skel({ ch = 6 }: { ch?: number }) {
  return (
    <span role="status" aria-label={t.common.loading} className="skel" style={{ width: `${ch}ch` }} />
  );
}

/** A list that is still loading: `n` row-shaped placeholders. `label` is what a screen reader hears. */
export function SkelRows({ n = 3, label = t.common.loading }: { n?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} aria-hidden className="flex items-center gap-4 rounded-card border border-line bg-surface px-5 py-5 text-ink">
          <span className="flex flex-1 flex-col gap-2.5">
            <span className="skel" style={{ width: "9ch", height: 16 }} />
            <span className="skel" style={{ width: "22ch", height: 12, opacity: 0.6 }} />
          </span>
          <span className="skel" style={{ width: "11ch", height: 24, borderRadius: 999 }} />
        </div>
      ))}
    </div>
  );
}

/* ---------- Layout ---------- */

type CardTone = "default" | "warning" | "danger" | "success" | "plum";
const cardTone: Record<CardTone, string> = {
  default: "border-line bg-surface",
  warning: "border-warning-line bg-surface",
  danger: "border-danger-line bg-surface",
  success: "border-success-line bg-surface",
  plum: "border-plum-line bg-plum",
};

export function Card({ children, className = "", tone = "default" }: { children: ReactNode; className?: string; tone?: CardTone }) {
  return <section className={`rounded-card border p-7 ${cardTone[tone]} ${className}`}>{children}</section>;
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 className="text-[32px] font-[650] leading-[1.1] tracking-[-0.03em] sm:text-[38px]">{children}</h1>;
}

export function H2({ children, className = "", id }: { children: ReactNode; className?: string; id?: string }) {
  return <h2 id={id} className={`text-[24px] font-semibold tracking-[-0.02em] sm:text-[26px] ${className}`}>{children}</h2>;
}

/** Mono uppercase label (EXPORTER, NEXT STEP · BUYER…). */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`font-mono text-[13px] font-medium uppercase tracking-[0.1em] text-muted sm:text-[14px] ${className}`}>{children}</div>;
}

/** The main number of a card: 52px, the unit at 24px in text-2. */
export function BigAmount({ value, unit = "USDC", className = "" }: { value: ReactNode; unit?: string; className?: string }) {
  return (
    <p className={`rise text-[42px] font-[650] leading-none tracking-[-0.035em] tabular-nums sm:text-[52px] ${className}`}>
      {value} {unit && <span className="text-[22px] font-semibold tracking-normal text-ink-2 sm:text-[24px]">{unit}</span>}
    </p>
  );
}

/* ---------- Buttons ---------- */

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "neutral" | "ghost";
  /** "custom": no size classes, the caller's className sets height, padding and radius. */
  size?: "lg" | "md" | "sm" | "custom";
};

const btnVariant = {
  primary: "bg-primary text-primary-fg hover:bg-primary-hover",
  secondary: "border border-btn-2-line bg-btn-2 text-ink hover:bg-btn-2-hover",
  /** Disabled in-flight state after the wallet signed ("Sent, waiting for confirmation…"). */
  neutral: "bg-line text-ink",
  ghost: "text-link hover:text-link-hover underline-offset-4 hover:underline",
};
const btnSize = {
  lg: "h-[62px] w-full rounded-control px-6 text-[18px] font-[650] sm:text-[19px]",
  md: "h-[52px] rounded-control px-5 text-[16px] font-semibold",
  sm: "h-10 rounded-control px-3.5 text-[15px] font-semibold",
  custom: "",
};

/** Primary = coral, the one action of a card (full width). Secondary = outlined. */
export function Button({ variant = "primary", size, className = "", ...rest }: BtnProps) {
  const s = size ?? (variant === "primary" || variant === "neutral" ? "lg" : variant === "ghost" ? undefined : "md");
  return (
    <button
      className={`inline-flex items-center justify-center gap-2.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed ${
        variant === "primary" ? "btn-press btn-primary disabled:bg-primary disabled:opacity-45 disabled:saturate-50" : variant === "ghost" ? "disabled:opacity-50" : "btn-press disabled:opacity-55"
      } ${btnVariant[variant]} ${s ? btnSize[s] : "text-[16px] font-semibold"} ${className}`}
      {...rest}
    />
  );
}

/** A link styled as the coral primary button (landing CTAs). */
export function ButtonLink({ href, children, variant = "primary", className = "" }: { href: string; children: ReactNode; variant?: "primary" | "secondary"; className?: string }) {
  return (
    <Link
      href={href}
      className={`btn-press inline-flex items-center justify-center gap-2.5 rounded-control px-7 py-[18px] text-[18px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 ${
        variant === "primary" ? "btn-primary bg-primary text-primary-fg hover:bg-primary-hover" : "border border-future bg-[rgba(12,10,18,.55)] text-ink hover:bg-btn-2"
      } ${className}`}
    >
      {children}
    </Link>
  );
}

/* ---------- Details ---------- */

/** A closed details box: the summary stays visible without a click, the list opens. */
export function DetailsBox({
  summary,
  children,
  className = "",
  open = false,
}: {
  summary: ReactNode;
  children: ReactNode;
  className?: string;
  open?: boolean;
}) {
  return (
    <details open={open} className={`rounded-card border border-line bg-details ${className}`}>
      <summary className="flex items-center gap-3 px-5 py-[18px] text-[16px] font-semibold sm:text-[17px]">
        {summary}
        <Icon name="chevronDown" size={18} className="chev ml-auto transition-transform" />
      </summary>
      <div className="px-5 pb-5 text-[16px] leading-relaxed text-ink-2">{children}</div>
    </details>
  );
}

/* ---------- Status ---------- */

export type PillTone = "wait" | "prog" | "ok" | "bad";
const pillTone: Record<PillTone, { cls: string; icon: IconName }> = {
  wait: { cls: "bg-warning-bg text-warning", icon: "clock" },
  prog: { cls: "bg-neutral text-ink", icon: "ring" },
  ok: { cls: "bg-success-bg text-success", icon: "check" },
  bad: { cls: "bg-danger-bg text-danger", icon: "x" },
};

/** Status pill: icon + word, never colour alone. */
export function Pill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  const p = pillTone[tone];
  return (
    <span className={`rise inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-[7px] text-[14px] font-semibold sm:text-[15px] ${p.cls}`}>
      <Icon name={p.icon} size={16} strokeWidth={tone === "ok" ? 2.4 : 2.2} />
      {children}
    </span>
  );
}

const statusTone: Record<Status, PillTone> = {
  [Status.None]: "prog",
  [Status.Registered]: "wait",
  [Status.Confirmed]: "prog",
  [Status.Funded]: "prog",
  [Status.Repaid]: "ok",
  [Status.Defaulted]: "bad",
};

/** The plain status (for the time-aware pill with due soon / past due, use StatusPill in Receivable.tsx). */
export function StatusBadge({ status }: { status: Status }) {
  return <Pill tone={statusTone[status]}>{t.pill.byStatus[status]}</Pill>;
}

/* ---------- Notices ---------- */

type NoticeTone = "info" | "warning" | "danger" | "success";
const noticeTone: Record<NoticeTone, { cls: string; icon: IconName; text: string }> = {
  info: { cls: "border-btn-2-line bg-btn-2", icon: "alert", text: "text-ink" },
  warning: { cls: "border-warning-line bg-warning-bg/60", icon: "warning", text: "text-warning" },
  danger: { cls: "border-danger-line bg-danger-bg", icon: "x", text: "text-danger" },
  success: { cls: "border-success-line bg-success-bg", icon: "checkCircle", text: "text-success" },
};

/**
 * A boxed message. With `title`, the title carries the tone's icon and colour ("Error · wrong network");
 * without one, the icon sits before the text. Never colour alone.
 */
export function Notice({ tone = "info", title, icon, children }: { tone?: NoticeTone; title?: ReactNode; icon?: IconName; children?: ReactNode }) {
  const n = noticeTone[tone];
  return (
    <div className={`flex items-start gap-3.5 rounded-card border px-5 py-4 text-[16px] leading-relaxed ${n.cls}`}>
      <Icon name={icon ?? n.icon} size={22} strokeWidth={2} className={`mt-0.5 ${n.text}`} />
      <div className="min-w-0 flex-1 space-y-1">
        {title && <p className={`font-semibold ${n.text}`}>{title}</p>}
        {children && <div className={title ? "text-ink-2" : ""}>{children}</div>}
      </div>
    </div>
  );
}

/** Inline error line under a field: icon + text. */
export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <span className="flex items-start gap-1.5 text-[14px] text-danger">
      <Icon name="x" size={16} className="mt-0.5" />
      <span>{children}</span>
    </span>
  );
}

/* ---------- Forms ---------- */

export function Field({ label, children, help, error, as = "label" }: { label: ReactNode; children: ReactNode; help?: ReactNode; error?: string; as?: "label" | "div" }) {
  const Tag = as;
  return (
    <Tag className="block space-y-2.5">
      <span className="block text-[16px] font-medium text-ink-2">{label}</span>
      {children}
      {help && <span className="block text-[14px] leading-relaxed text-muted">{help}</span>}
      {error && <ErrorText>{error}</ErrorText>}
    </Tag>
  );
}

export const inputCls =
  "h-[58px] w-full rounded-input border border-line bg-surface-2 px-4 text-[18px] font-medium text-ink outline-none transition-shadow placeholder:text-muted focus:border-primary focus:ring-[3px] focus:ring-primary/20 disabled:opacity-50 [color-scheme:dark]";

/* ---------- Lists ---------- */

/** One invoice as a row: amount and a muted line on the left, a pill and a chevron on the right. */
export function Row({ href, amount, line, pill }: { href: string; amount: ReactNode; line: ReactNode; pill?: ReactNode }) {
  return (
    <Link
      href={href}
      className="row-press flex items-center gap-4 rounded-card border border-line bg-surface px-5 py-5 text-ink transition-colors hover:border-future hover:bg-btn-2 sm:gap-[18px] sm:px-[22px]"
    >
      {/* On phones the pill goes under the text, so a long one ("Repaid under recourse") can't squeeze it. */}
      <span className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:gap-[18px]">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-[20px] font-semibold tabular-nums sm:text-[22px]">{amount}</span>
          <span className="text-[15px] text-muted sm:text-[16px]">{line}</span>
        </span>
        {pill && <span className="self-start sm:self-auto">{pill}</span>}
      </span>
      <Icon name="chevronRight" size={20} className="text-muted" />
    </Link>
  );
}

/** Label / value pairs inside a card. */
export function Dl({ items }: { items: { label: ReactNode; value: ReactNode; sub?: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {items.map((it, i) => (
        <div key={i} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5 first:pt-0 last:pb-0">
          <dt className="text-[16px] text-ink-2">{it.label}</dt>
          <dd className="text-right">
            <div className="text-[17px] font-semibold tabular-nums">{it.value}</div>
            {it.sub && <div className="text-[14px] text-muted">{it.sub}</div>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
