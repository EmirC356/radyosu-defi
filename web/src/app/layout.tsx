import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Header } from "@/components/Header";
import { Providers } from "@/components/Providers";
import { TxToast } from "@/components/TxToast";
import { NetworkBanner, NoGasPanel } from "@/components/Wallet";
import { t } from "@/i18n";
import "./globals.css";

const geist = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: t.app.name,
  description: t.app.tagline,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${geist.variable} ${geistMono.variable}`}>
      <body className="relative flex min-h-full flex-col">
        <div aria-hidden className="page-glow pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem]" />
        <Providers>
          <Header />
          <NetworkBanner />
          <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-10">
            <NoGasPanel />
            {children}
          </main>
          <footer className="border-t border-line py-5 text-center text-xs text-muted">{t.app.testnet}</footer>
          <TxToast />
        </Providers>
      </body>
    </html>
  );
}
