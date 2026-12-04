import type { ButtonHTMLAttributes, ReactNode } from "react";
import { t } from "@/i18n";
import { Status } from "@/lib/receivable";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-card border border-line bg-surface p-5 ${className}`}>{children}</section>;
}

export function H1({ children }: { children: ReactNode }) {
  return <h1 className="text-[30px] font-semibold leading-[1.15] tracking-[-0.02em]">{children}</h1>;
}

export function H2({ children }: { children: ReactNode }) {
  return <h2 className="text-base font-semibold">{children}</h2>;
}

/** Small uppercase label (AMOUNT, DUE IN…), per Naz's style note. */
export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`text-[11px] font-medium uppercase tracking-[0.12em] text-muted ${className}`}>{children}</div>;
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" };

/** Primary = the one main action on a screen (brand kit: the accent appears once per screen). */
export function Button({ variant = "primary", className = "", ...rest }: BtnProps) {
  const styles = {
    primary: "bg-primary text-primary-fg hover:brightness-110",
    secondary: "border border-line bg-surface-2 text-ink hover:border-muted",
    ghost: "text-primary hover:underline px-0",
  }[variant];
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-card px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...rest}
    />
  );
}

export function SimBadge() {
  return (
    <span className="shrink-0 rounded-full bg-sim px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-sim-fg">
      {t.simulated.label}
    </span>
  );
}

export function SimulatedBadge({ note }: { note?: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-card border border-sim/30 bg-sim/[0.06] px-3 py-2 text-sm">
      <SimBadge />
      {note && <span className="text-muted">{note}</span>}
    </div>
  );
}

const statusTone: Record<Status, string> = {
  [Status.None]: "border-line text-muted",
  [Status.Registered]: "border-line text-ink",
  [Status.Confirmed]: "border-info/40 text-info",
  [Status.Funded]: "border-info/40 bg-info/10 text-info",
  [Status.Repaid]: "border-success/40 bg-success/10 text-success",
  [Status.Defaulted]: "border-danger/40 bg-danger/10 text-danger",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${statusTone[status]}`}>
      {t.status[status]}
    </span>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "danger" | "success"; children: ReactNode }) {
  const toneCls = {
    info: "border-info/30 bg-info/5",
    warning: "border-warning/30 bg-warning/5",
    danger: "border-danger/30 bg-danger/5",
    success: "border-success/30 bg-success/5",
  }[tone];
  return <div className={`rounded-card border px-4 py-3 text-sm ${toneCls}`}>{children}</div>;
}

export function Field({ label, children, help, error }: { label: string; children: ReactNode; help?: ReactNode; error?: string }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {help && <span className="block text-xs text-muted">{help}</span>}
      {error && <span className="block text-xs text-danger">{error}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-card border border-line bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-muted focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50 [color-scheme:dark]";
