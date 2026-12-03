import Link from "next/link";
import { JudgePath } from "@/components/Demo";
import { HomeStats } from "@/components/HomeStats";
import { Card, H1, H2, SimulatedBadge } from "@/components/ui";
import { t } from "@/i18n";

export default function Home() {
  return (
    <>
      <div className="space-y-3">
        <p className="text-sm text-muted">{t.app.tagline}</p>
        <H1>{t.home.title}</H1>
        <p className="max-w-3xl text-muted">{t.home.lead}</p>
      </div>

      <JudgePath />

      <Card>
        <H2>{t.home.flowTitle}</H2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-4">
          {t.home.steps.map((s, i) => (
            <li key={i} className="rounded-card bg-surface-2 p-3 text-sm">
              <div className="text-xs font-semibold text-muted">
                {i + 1}. {s.role}
              </div>
              <div className="mt-1">{s.text}</div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Link href="/isletme" className="rounded-card bg-primary px-4 py-2 text-sm font-medium text-primary-fg hover:opacity-90">
            {t.home.start} →
          </Link>
          <span className="text-xs text-muted">{t.home.needs}</span>
        </div>
        <p className="mt-3 text-xs text-muted">{t.home.roles}</p>
        <div className="mt-5 space-y-2">
          <SimulatedBadge note={t.simulated.invoice} />
          <SimulatedBadge note={t.simulated.buyer} />
          <SimulatedBadge note={t.simulated.usdc} />
          <SimulatedBadge note={t.simulated.kyc} />
          <SimulatedBadge note={t.simulated.demoStep} />
        </div>
      </Card>

      <HomeStats />
    </>
  );
}
