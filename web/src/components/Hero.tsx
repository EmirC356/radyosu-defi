import Link from "next/link";
import { t } from "@/i18n";
import { ButtonLink, Eyebrow } from "./ui";

/**
 * Landing hero: a decorative port at sunset (striped sun, skyline, a crane lifting a container, a container ship sailing across,
 * a perspective grid floor). CSS and SVG only, aria-hidden; all motion stops under prefers-reduced-motion.
 * The sunset colours are illustration only, never UI.
 */
/** Container stacks on deck, stern to bow: the number of tiers in each bay. */
const BAYS = [3, 4, 4, 3, 4, 2, 4, 3, 2];
const BOX = ["#2b1a3a", "#4a2244", "#3a2a50", "#5a2a4a"];

/**
 * A container ship in silhouette, sailing to the right: bridge and funnel at the stern, stacks of containers, a raked
 * bow, a wake behind. It bobs slightly on the water.
 */
function Ship() {
  return (
    <svg viewBox="-70 0 500 96" width="430" height="83" className="overflow-visible">
      <defs>
        <linearGradient id="hero-wake" x1="0" x2="1">
          <stop offset="0" stopColor="#ffc27d" stopOpacity="0" />
          <stop offset="1" stopColor="#ffc27d" stopOpacity="0.45" />
        </linearGradient>
      </defs>
      {/* wake */}
      <g stroke="url(#hero-wake)" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M-68 84H8" />
        <path d="M-44 90H2" />
        <path d="M-58 78H4" strokeWidth="1.2" />
      </g>
      <g className="hero-bob" style={{ transformOrigin: "210px 80px" }}>
        {/* bridge, funnel and mast */}
        <g fill="#140b1c">
          <rect x="24" y="12" width="44" height="40" />
          <rect x="18" y="12" width="56" height="6" />
          <rect x="34" y="0" width="13" height="12" />
          <rect x="59" y="-8" width="2" height="20" />
          <rect x="54" y="-3" width="12" height="1.6" />
        </g>
        <rect x="34" y="3" width="13" height="3" fill="#ff8a5c" opacity="0.7" />
        <g fill="#ffc27d" opacity="0.75">
          {[28, 36, 44, 52, 60].map((x) => (
            <rect key={x} x={x} y="21" width="5" height="3" />
          ))}
          {[28, 44, 60].map((x) => (
            <rect key={x} x={x} y="31" width="5" height="3" />
          ))}
        </g>
        {/* containers */}
        {BAYS.map((tiers, bay) =>
          Array.from({ length: tiers }, (_, tier) => (
            <rect key={`${bay}-${tier}`} x={82 + bay * 32} y={52 - (tier + 1) * 10} width="30" height="9.2" fill={BOX[(bay * 3 + tier) % BOX.length]} />
          )),
        )}
        <rect x="384" y="40" width="2" height="12" fill="#140b1c" />
        {/* hull: stern on the left, raked bow on the right */}
        <path d="M2 52H412L384 80Q380 84 372 84H20Q13 84 11 78Z" fill="#0f0916" />
        <path d="M9 72H391" stroke="#3a2142" strokeWidth="1.5" />
      </g>
      {/* bow wave */}
      <path d="M382 86q10 -7 22 0" stroke="#ffc27d" strokeOpacity="0.35" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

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
      {/* The skyline fades out behind the text column on desktop, so the pitch never sits on silhouettes. */}
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="hero-fade absolute inset-x-0 top-[340px] h-[102px] w-full">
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
      {/* On desktop the ship comes out of the dusk right of the text column, so it never crosses the pitch. */}
      <div className="hero-fade absolute inset-0">
        <div className="hero-sail absolute left-0 top-[362px] w-[430px]">
          <Ship />
        </div>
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
