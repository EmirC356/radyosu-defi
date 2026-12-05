import type { ReactNode } from "react";
import { Eyebrow, H1 } from "./ui";
import { NoGasPanel } from "./Wallet";

/**
 * One centred column (MetaMask Send style) with the sunset glow at the top. 560px for the role pages, 600px for
 * the pool and the invoice detail, 1120px (`table`) for the marketplace table.
 */
export function Page({
  eyebrow,
  title,
  lead,
  wide = false,
  table = false,
  children,
}: {
  eyebrow?: string;
  title?: ReactNode;
  lead?: ReactNode;
  wide?: boolean;
  table?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="role-glow flex-1">
      <div className={`mx-auto flex w-full flex-col gap-8 px-5 pb-20 pt-14 ${table ? "max-w-[1120px]" : wide ? "max-w-[600px]" : "max-w-[560px]"}`}>
        {(eyebrow || title) && (
          <div className="space-y-2">
            {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
            {title && <H1>{title}</H1>}
            {lead && <p className="pt-2 text-[17px] leading-relaxed text-ink-2">{lead}</p>}
          </div>
        )}
        <NoGasPanel />
        {children}
      </div>
    </div>
  );
}

