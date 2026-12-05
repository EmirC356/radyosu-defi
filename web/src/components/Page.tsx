import type { ReactNode } from "react";
import { Eyebrow, H1 } from "./ui";
import { NoGasPanel } from "./Wallet";

/**
 * One page with the sunset glow at the top. Below 1024px every page is one centred column (MetaMask Send style):
 * 560px, or 600px with `wide`. From 1024px up: `split` pages use a 1120px container and lay their blocks out in
 * two columns (Split, below), `mid` pages one 760px column, `table` (the marketplace) 1120px at every width.
 */
export function Page({
  eyebrow,
  title,
  lead,
  wide = false,
  table = false,
  split = false,
  mid = false,
  children,
}: {
  eyebrow?: string;
  title?: ReactNode;
  lead?: ReactNode;
  wide?: boolean;
  table?: boolean;
  split?: boolean;
  mid?: boolean;
  children: ReactNode;
}) {
  const width = table ? "max-w-[1120px]" : `${wide ? "max-w-[600px]" : "max-w-[560px]"} ${split ? "lg:max-w-[1120px]" : mid ? "lg:max-w-[760px]" : ""}`;
  return (
    <div className="role-glow flex-1">
      <div className={`mx-auto flex w-full flex-col gap-8 px-5 pb-20 pt-14 ${width}`}>
        {(eyebrow || title) && (
          <div className="space-y-2">
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            {title && <H1>{title}</H1>}
            {lead && <p className="max-w-[640px] pt-2 text-[17px] leading-relaxed text-ink-2">{lead}</p>}
          </div>
        )}
        <div className="max-w-[640px] empty:hidden">
          <NoGasPanel />
        </div>
        {children}
      </div>
    </div>
  );
}

/**
 * Two columns from 1024px up (the action on the left, its context on the right). Below that the columns dissolve
 * (display: contents) and their cells stack in one column in `order`, so the phone layout keeps its own sequence.
 */
export function Split({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">{children}</div>;
}

export function Col({ children }: { children: ReactNode }) {
  return <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-8">{children}</div>;
}

const orderCls = ["", "order-1", "order-2", "order-3", "order-4", "order-5", "order-6"];

/** One block of a column; `order` (1 to 6) is its place in the single column on narrow screens. */
export function Cell({ order, children, className = "" }: { order: 1 | 2 | 3 | 4 | 5 | 6; children: ReactNode; className?: string }) {
  return <div className={`flex min-w-0 flex-col gap-8 empty:hidden lg:order-none ${orderCls[order]} ${className}`}>{children}</div>;
}
