"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@/i18n";
import { WalletButton } from "./Wallet";

const links = [
  { href: "/isletme", label: t.nav.seller },
  { href: "/alici", label: t.nav.buyer },
  { href: "/yatirimci", label: t.nav.investor },
];

export function Header() {
  const path = usePathname();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="font-semibold">
            {t.app.name}
          </Link>
          <nav className="flex gap-1 text-sm">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-card px-3 py-1.5 ${path === l.href ? "bg-surface-2 font-medium" : "text-muted hover:text-ink"}`}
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
