import Link from "next/link";
import { JudgePath, LiveRun } from "@/components/Demo";
import { HomeStats } from "@/components/HomeStats";
import { Mocks } from "@/components/Mocks";
import { Card, Eyebrow, H2 } from "@/components/ui";
import { t } from "@/i18n";

export default function Home() {
  return (
    <>
      <section className="rise space-y-5 pt-4">
        <Eyebrow>{t.home.eyebrow}</Eyebrow>
        <h1 className="max-w-3xl text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-[52px]">{t.home.title}</h1>
        <p className="max-w-2xl text-lg leading-relaxed text-ink/90">{t.home.pitch}</p>
        <p className="max-w-2xl text-sm leading-relaxed text-muted">{t.home.why}</p>
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <Link href="/seller" className="rounded-card bg-primary px-5 py-2.5 text-sm font-semibold text-primary-fg hover:brightness-110">
            {t.home.start} →
          </Link>
          <span className="text-xs text-muted">{t.home.needs}</span>
        </div>
      </section>

      <div className="rise grid gap-4 [animation-delay:80ms] md:grid-cols-2">
        <JudgePath />
        <LiveRun />
      </div>

      <section className="rise space-y-3 [animation-delay:140ms]">
        <H2>{t.home.whereTitle}</H2>
        <div className="overflow-hidden rounded-card border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface">
              <tr>
                {t.home.whereCols.map((c) => (
                  <th key={c} scope="col" className="px-4 py-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-muted">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.home.where.map(([step, where], i) => {
                const onChain = i === t.home.where.length - 1;
                return (
                  <tr key={step} className="border-t border-line">
                    <td className="px-4 py-3">{step}</td>
                    <td className={`px-4 py-3 ${onChain ? "font-semibold text-primary" : "text-muted"}`}>{where}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Card className="rise [animation-delay:200ms]">
        <H2>{t.home.flowTitle}</H2>
        <ol className="mt-4 grid gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-4">
          {t.home.steps.map((s, i) => (
            <li key={i} className="bg-surface-2 p-4 text-sm">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-xs text-primary">0{i + 1}</span>
                <Eyebrow>{s.role}</Eyebrow>
              </div>
              <div className="mt-2 leading-relaxed">{s.text}</div>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-muted">{t.home.roles}</p>
      </Card>

      <section className="space-y-3">
        <H2>{t.home.mocksTitle}</H2>
        <Mocks />
      </section>

      <HomeStats />
    </>
  );
}
