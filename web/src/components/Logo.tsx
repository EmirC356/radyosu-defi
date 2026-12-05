import Link from "next/link";
import { t } from "@/i18n";

/**
 * The one place the logo is drawn: Naz's ship-and-blocks logo with its "peshin" wordmark (public/brand/logo.svg,
 * the dark-background version from Radyosu-4vision/naz/logo/). The favicon is the same mark (src/app/icon.svg).
 */
export function Logo({ height = 26 }: { height?: number }) {
  return (
    <Link href="/" className="inline-flex items-center" aria-label={`${t.app.name}, home`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a tiny static SVG; next/image adds nothing here */}
      <img src="/brand/logo.svg" alt="" width={Math.round((height * 202) / 64)} height={height} />
    </Link>
  );
}
