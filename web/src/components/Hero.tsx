import Link from "next/link";
import { t } from "@/i18n";
import { ButtonLink, Eyebrow } from "./ui";

/**
 * Landing hero: a decorative port at sunset (striped sun, skyline, a crane lifting a container, a ship sailing across,
 * a perspective grid floor). CSS and SVG only, aria-hidden; all motion stops under prefers-reduced-motion.
 * The sunset colours are illustration only, never UI.
 */
function Scene() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <div
        className="hero-sun absolute left-[58%] top-[208px] hidden h-[420px] w-[420px] rounded-full lg:block"
        style={{ background: "linear-gradient(180deg, #ffc27d 0%, #ff8a5c 45%, #d9467f 80%)", boxShadow: "0 0 120px rgba(255,138,92,.25)" }}
      />
      <div
        className="absolute left-1/2 top-[300px] hidden h-[160px] w-[760px] lg:block"
        style={{ background: "radial-gradient(ellipse at center, rgba(255,138,92,.18), transparent 70%)" }}
      />
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute inset-x-0 top-[340px] h-[102px] w-full">
        <path
          d="M0 120V70h60v-20h40v30h50V40h30v40h70V58h50v22h40V30h24v50h90V62h60v18h300V48h40v32h60V20h30v60h80V56h50v24h40V44h40v36h90V64h70v56z"
          fill="#160d20"
        />
      </svg>
      <svg viewBox="0 0 420 230" className="absolute left-[66%] top-[212px] hidden h-[230px] w-[420px] lg:block">
        <g stroke="#120a1a" strokeWidth="7" fill="none">
          <path d="M60 230V40M130 230V40M60 40h300M60 120h70M60 60l70 60M130 60l-70 60M250 230V60M320 230V60M250 60h70M250 150h70" />
        </g>
        <path d="M360 40v14" stroke="#120a1a" strokeWidth="3" />
        <g className="hero-lift">
          <path d="M340 40v58" stroke="#120a1a" strokeWidth="2" />
          <rect x="318" y="98" width="46" height="22" fill="#3a2142" />
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 top-[440px] overflow-hidden [perspective:340px]" style={{ background: "linear-gradient(180deg, #24112c, #0a0a0a 85%)" }}>
        <div
          className="hero-floor absolute -left-1/2 -right-1/2 top-0 h-[600px] origin-top [transform:rotateX(62deg)]"
          style={{
            backgroundImage: "linear-gradient(rgba(255,138,92,.28) 1px, transparent 1px), linear-gradient(90deg, rgba(255,138,92,.16) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
          }}
        />
        <div className="absolute left-[60%] top-0 h-[160px] w-[360px] blur-[18px]" style={{ background: "linear-gradient(180deg, rgba(255,138,92,.28), transparent)" }} />
      </div>
      <div className="hero-sail absolute left-0 top-[388px] w-[380px]">
        <svg viewBox="0 0 380 72" width="380" height="72">
          <rect x="22" y="6" width="34" height="28" fill="#140b1c" />
          <rect x="30" y="0" width="8" height="8" fill="#140b1c" />
          <g fill="#2b1a3a">
            <rect x="64" y="18" width="40" height="16" />
            <rect x="150" y="18" width="40" height="16" />
            <rect x="236" y="18" width="40" height="16" />
          </g>
          <g fill="#4a2244">
            <rect x="106" y="18" width="42" height="16" />
            <rect x="192" y="18" width="42" height="16" />
            <rect x="278" y="18" width="40" height="16" />
          </g>
          <g fill="#3a2a50">
            <rect x="80" y="2" width="40" height="15" />
            <rect x="170" y="2" width="40" height="15" />
            <rect x="250" y="2" width="40" height="15" />
          </g>
          <path d="M0 34h370l-22 30H18z" fill="#0f0916" />
        </svg>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section
      aria-label={t.app.name}
      className="relative overflow-hidden"
      style={{ minHeight: 700, background: "linear-gradient(180deg, #0a0a0a 0%, #160f26 38%, #2d1636 58%, #4a1e3c 68%)" }}
    >
      <Scene />
      <div className="relative z-[2] mx-auto max-w-[1240px] px-5 pb-16 pt-[96px] sm:px-8 sm:pt-[110px]">
        <Eyebrow className="mb-[18px]">{t.home.eyebrow}</Eyebrow>
        <h1 className="max-w-[760px] text-[clamp(48px,7vw,96px)] font-bold leading-[0.98] tracking-[-0.045em]">
          {t.home.title}
          <br />
          <span className="text-ink-2">{t.home.title2}</span>
        </h1>
        <p className="mt-[26px] max-w-[560px] text-[18px] leading-[1.5] text-ink-soft sm:text-[21px]">{t.home.pitch}</p>
        <div className="mt-9 flex flex-wrap gap-3.5">
          <ButtonLink href="/seller">
            {t.home.start} <span aria-hidden>→</span>
          </ButtonLink>
          <Link
            href="#try"
            className="btn-press inline-flex items-center justify-center rounded-control border border-future bg-[rgba(12,10,18,.55)] px-7 py-[18px] text-[18px] font-semibold text-ink transition-colors hover:bg-btn-2"
          >
            {t.liveRun.start}
          </Link>
        </div>
      </div>
    </section>
  );
}
