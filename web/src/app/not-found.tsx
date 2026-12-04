import Link from "next/link";
import { H1 } from "@/components/ui";
import { t } from "@/i18n";

export default function NotFound() {
  return (
    <div className="space-y-3 py-10">
      <H1>{t.common.notFoundTitle}</H1>
      <p className="text-muted">{t.common.notFoundBody}</p>
      <Link href="/" className="text-primary underline">
        {t.common.home}
      </Link>
    </div>
  );
}
