import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { TxToast } from "@/components/TxToast";
import { NetworkBanner } from "@/components/Wallet";
import { t } from "@/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: t.app.name,
  description: t.app.tagline,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={t.locale.slice(0, 2)} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Providers>
          <Header />
          <NetworkBanner />
          <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8">{children}</main>
          <footer className="border-t border-line py-4 text-center text-xs text-muted">{t.app.testnet}</footer>
          <TxToast />
        </Providers>
      </body>
    </html>
  );
}
