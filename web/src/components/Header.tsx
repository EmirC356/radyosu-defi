"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n";
import { POOL_ADDRESS } from "@/lib/config";
import { Logo } from "./Logo";
import { WalletButton } from "./Wallet";

const links = [
  { href: "/seller", label: t.nav.seller },
  { href: "/buyer", label: t.nav.buyer },
  { href: "/funder", label: t.nav.investor },
  // The pool link exists only when a pool address is configured.
  ...(POOL_ADDRESS ? [{ href: "/pool", label: t.nav.pool }] : []),
];

export function Header() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-7">
          <Logo />
          <nav className="flex gap-1 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-card px-3 py-1.5 transition-colors ${path === l.href ? "bg-surface text-ink" : "text-muted hover:text-ink"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <WalletButton />
      </div>
    </header>
  );
}
