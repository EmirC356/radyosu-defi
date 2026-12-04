import Link from "next/link";
import { Page } from "@/components/Page";
import { t } from "@/i18n";

export default function NotFound() {
  return (
    <Page title={t.common.notFoundTitle}>
      <p className="text-[17px] text-ink-2">{t.common.notFoundBody}</p>
      <Link href="/" className="link text-[17px] font-semibold">
        {t.common.home} →
      </Link>
    </Page>
  );
}
