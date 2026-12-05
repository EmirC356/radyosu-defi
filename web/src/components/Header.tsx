"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n";
import { LISTINGS_ADDRESS, POOL_ADDRESS } from "@/lib/config";
import { Logo } from "./Logo";
import { WalletButton } from "./Wallet";

const links = [
  { href: "/seller", label: t.nav.seller },
  { href: "/buyer", label: t.nav.buyer },
  { href: "/funder", label: t.nav.investor },
  // The pool link exists only when a pool address is configured.
  ...(POOL_ADDRESS ? [{ href: "/pool", label: t.nav.pool }] : []),
  // The marketplace link exists only when the listing registry is configured.
  ...(LISTINGS_ADDRESS ? [{ href: "/marketplace", label: t.nav.marketplace }] : []),
];

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-tab bg-bg/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-x-7 gap-y-3 px-5 py-4 sm:px-8">
        <Logo />
        <nav aria-label="Roles" className="order-3 flex w-full gap-1.5 overflow-x-auto text-[16px] font-medium sm:order-none sm:w-auto">
          {links.map((l) => {
            const active = path === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-[10px] px-4 py-2.5 transition-colors ${active ? "bg-tab text-ink" : "text-muted hover:text-ink"}`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto">
          <WalletButton />
        </div>
      </div>
    </header>
  );
}
