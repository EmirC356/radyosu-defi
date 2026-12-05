import Link from "next/link";
import { t } from "@/i18n";

/**
 * Home: who sends what to whom, as a slow loop. An illustration, not live data: the amounts are those of
 * invoice #1 on Fuji (README §3.2: 100 USDC face, 97 to the exporter, 99.70 back to the funder, 0.30 fee).
 * CSS only (globals.css, .flow-*); under prefers-reduced-motion every amount rests on its arrow.
 */
const NODE_W = 190;
const NODE_H = 68;
const nodes = [
  { x: 120, label: t.home.flow.exporter },
  { x: 480, label: t.home.flow.buyer },
  { x: 840, label: t.home.flow.funder },
];

function Chip({ x, y, text, cls, tone = "ink" }: { x: number; y: number; text: string; cls: string; tone?: "ink" | "muted" }) {
  const w = text.length * 9.6 + 28;
  return (
    <g className={cls}>
      <g transform={`translate(${x} ${y})`}>
        <rect x={-w / 2} y={-17} width={w} height={34} rx={17} fill="var(--color-surface)" stroke={tone === "ink" ? "var(--color-ink)" : "var(--color-future)"} strokeWidth={1.5} />
        <text x={0} y={5.5} textAnchor="middle" fontSize={16} fontWeight={600} fill={tone === "ink" ? "var(--color-ink)" : "var(--color-muted)"} className="tabular-nums">
          {text}
        </text>
      </g>
    </g>
  );
}

export function FlowDiagram() {
  const f = t.home.flow;
  return (
    <figure className="mb-9 hidden md:block">
      <svg viewBox="0 0 960 250" role="img" aria-label={f.alt} className="w-full" fontFamily="var(--font-sans)">
        <defs>
          <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0l10 5-10 5z" fill="var(--color-future)" />
          </marker>
        </defs>
        {/* 1 Exporter → Buyer (the invoice), 4 Buyer → Funder (repayment), 3 Funder → Exporter (funding, the lower lane) */}
        <g stroke="var(--color-future)" strokeWidth={2} fill="none">
          <path d="M219 84H381" markerEnd="url(#flow-arrow)" />
          <path d="M579 84H741" markerEnd="url(#flow-arrow)" />
          <path d="M840 122V196H120V126" markerEnd="url(#flow-arrow)" />
        </g>
        <g fontSize={15} fill="var(--color-muted)" textAnchor="middle">
          <text x={300} y={52}>{f.s1}</text>
          <text x={480} y={150}>{f.s2}</text>
          <text x={480} y={232}>{f.s3}</text>
          <text x={660} y={52}>{f.s4}</text>
        </g>
        {nodes.map((n, i) => (
          <g key={n.label}>
            <rect
              x={n.x - NODE_W / 2}
              y={50}
              width={NODE_W}
              height={NODE_H}
              rx={10}
              fill="var(--color-surface)"
              stroke="var(--color-line)"
              strokeWidth={1.5}
              className={i === 1 ? "flow-buyer" : undefined}
            />
            <text x={n.x} y={91} textAnchor="middle" fontSize={19} fontWeight={600} fill="var(--color-ink)">
              {n.label}
            </text>
          </g>
        ))}
        <path className="flow-check" d="M545 76l6 6 11-12" stroke="var(--color-success)" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Chip cls="flow-a" x={210} y={84} text={f.invoice} tone="muted" />
        <Chip cls="flow-b" x={840} y={196} text={f.funding} />
        <Chip cls="flow-c" x={570} y={84} text={f.repayment} />
        <text className="flow-fee tabular-nums" x={840} y={36} textAnchor="middle" fontSize={15} fill="var(--color-muted)">
          {f.fee}
        </text>
      </svg>
      <figcaption className="mt-2 text-[14px] leading-relaxed text-muted">
        {f.caption}{" "}
        <Link className="link" href="/invoice?id=1">
          {t.receivable.title("1")} →
        </Link>
      </figcaption>
    </figure>
  );
}
