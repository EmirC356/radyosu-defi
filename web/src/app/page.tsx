import { TryIt } from "@/components/Demo";
import { Hero } from "@/components/Hero";
import { HomePool } from "@/components/HomePool";
import { HomeStats } from "@/components/HomeStats";
import { MocksBox } from "@/components/Mocks";
import { t } from "@/i18n";

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="text-[34px] font-[650] tracking-[-0.03em] sm:text-[44px]">
      {children}
    </h2>
  );
}

export default function Home() {
  return (
    <>
      <Hero />
      <div className="mx-auto w-full max-w-[1240px] px-5 sm:px-8">
        <section aria-labelledby="pool" className="pb-6 pt-20 sm:pt-[110px]">
          <div className="mb-6">
            <SectionTitle id="pool">{t.home.poolTitle}</SectionTitle>
          </div>
          <HomePool />
        </section>

        <section aria-labelledby="how" className="pb-10 pt-16 sm:pt-20">
          <SectionTitle id="how">{t.home.flowTitle}</SectionTitle>
          <p className="mb-12 mt-3.5 max-w-[640px] text-[18px] text-muted sm:text-[19px]">{t.home.flowLead}</p>
          <div aria-hidden className="mb-9 h-[3px] rounded-[3px] bg-line">
            <div className="steps-track h-[3px] rounded-[3px] bg-ink" />
          </div>
          <ol className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {t.home.steps.map((s, i) => (
              <li key={i} className="rounded-[20px] border border-line bg-surface p-7">
                <span
                  className="steps-dot inline-grid h-11 w-11 place-items-center rounded-[12px] font-mono text-[18px] font-semibold"
                  style={{ animationDelay: `${i * 2.2}s` }}
                >
                  {i + 1}
                </span>
                <p className="mb-1.5 mt-[22px] font-mono text-[14px] font-medium uppercase tracking-[0.06em] text-muted">{s.role}</p>
                <h3 className="mb-2.5 text-[22px] font-semibold tracking-[-0.02em] sm:text-[24px]">{s.title}</h3>
                <p className="text-[16px] leading-relaxed text-ink-2 sm:text-[17px]">{s.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 max-w-[760px] text-[16px] leading-relaxed text-muted">{t.home.roles}</p>
        </section>

        <TryIt title={<SectionTitle id="tryh">{t.home.tryTitle}</SectionTitle>} />

        <section aria-labelledby="where" className="pb-10 pt-16 sm:pt-20">
          <div className="mb-10">
            <SectionTitle id="where">{t.home.whereTitle}</SectionTitle>
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {[
              { ...t.home.offChain, cls: "border-line" },
              { ...t.home.onChain, cls: "border-onchain-line bg-onchain" },
            ].map((col) => (
              <div key={col.tag} className={`rounded-card border p-7 sm:p-9 ${col.cls}`}>
                <p className="mb-5 font-mono text-[13px] font-medium uppercase tracking-[0.08em] text-muted sm:text-[14px]">{col.tag}</p>
                <ul className="flex flex-col gap-[18px] text-[18px] sm:text-[20px]">
                  {col.items.map((it) => (
                    <li key={it}>{it}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-7 max-w-[760px] text-[17px] leading-relaxed text-muted sm:text-[18px]">{t.home.why}</p>
          <div className="mt-4">
            <HomeStats />
          </div>
        </section>

        <div className="pb-20 pt-14">
          <MocksBox />
        </div>
      </div>
    </>
  );
}
