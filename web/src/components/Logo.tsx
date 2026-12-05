import Link from "next/link";
import { t } from "@/i18n";

/**
 * The one place the logo is drawn: Naz's ship-and-blocks logo with its "peshin" wordmark, coral (public/brand/logo.svg = naz/logo/logo-mercan.svg,
 * from Radyosu-4vision/naz/logo/). The favicon is the same mark (src/app/icon.svg = icon-mercan.svg).
 */
export function Logo({ height = 26 }: { height?: number }) {
  return (
    <Link href="/" className="inline-flex items-center" aria-label={`${t.app.name}, home`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG; next/image adds nothing here */}
      <img src="/brand/logo.svg" alt="" width={Math.round((height * 202) / 64)} height={height} />
    </Link>
  );
}
