import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Header } from "@/components/Header";
import { MocksPanel } from "@/components/Mocks";
import { Providers } from "@/components/Providers";
import { TxToast } from "@/components/TxToast";
import { NetworkBanner } from "@/components/Wallet";
import { t } from "@/i18n";
import "./globals.css";

const geist = Geist({ subsets: ["latin", "latin-ext"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: t.app.name,
  description: t.app.shareDescription,
  openGraph: { title: t.app.shareTitle, description: t.app.shareDescription, siteName: t.app.name, type: "website" },
  twitter: { card: "summary", title: t.app.shareTitle, description: t.app.shareDescription },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`h-full antialiased ${geist.variable} ${geistMono.variable}`}>
      <body className="flex min-h-full flex-col">
        <div aria-hidden className="site-bg">
          <div className="site-bg-glow" />
        </div>
        <Providers>
          <Header />
          <NetworkBanner />
          <main className="flex w-full flex-1 flex-col">{children}</main>
          <footer className="border-t border-line">
            <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-6 px-5 py-8 text-[15px] text-muted sm:px-8">
              <span>{t.app.testnet}</span>
              <a className="link" href={t.app.repoUrl} target="_blank" rel="noreferrer">
                {t.app.repo} ↗
              </a>
            </div>
          </footer>
          <TxToast />
          <MocksPanel />
        </Providers>
      </body>
    </html>
  );
}
