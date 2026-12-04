import Link from "next/link";
import { t } from "@/i18n";

/**
 * The one place the logo is drawn. For now: Naz's icon (public/brand/icon.svg) plus a text wordmark in Geist.
 * When the final logo files land, change only this component (and public/brand/, src/app/icon.svg).
 */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Link href="/" className="inline-flex items-center gap-2.5" aria-label={`${t.app.name}, home`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG; next/image adds nothing here */}
      <img src="/brand/icon.svg" alt="" width={size} height={size} className="rounded-[7px]" />
      <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink">{t.app.name}</span>
    </Link>
  );
}
