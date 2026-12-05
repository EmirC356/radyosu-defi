"use client";

import { useQuery } from "@tanstack/react-query";
import { readContract } from "@wagmi/core";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import { CHAIN, POOL_ADDRESS, txUrl } from "@/lib/config";
import { poolAbi } from "@/lib/poolAbi.generated";
import { Skel } from "./ui";

const ONE_SHARE = 10n ** 12n; // pool shares have 12 decimals

/**
 * The pool's four recorded moments on 4 Dec 2026 (contracts/DEPLOYMENT.md, "Pool demo" and "Default, then recourse").
 * `recorded` is the share price written there, shown only if the RPC can't serve past state.
 * The 0.962280 drop happened when #6 passed due date + grace (no transaction does it); it is read at the block of
 * the markDefaulted transaction, which changed nothing in the value.
 */
const POINTS = [
  { key: "deposit", block: 62051262n, tx: "0x971fcfc2f4276db8f3c25dd8fd143d573eface74f58de55882f2138728d9ce7b", recorded: 1_000000n },
  { key: "repaid", block: 62051274n, tx: "0x840a2970ef4bf28359a6a55af4e0981704b0f291d144d323ec2d97b32d5d5a18", recorded: 1_001079n },
  { key: "default", block: 62051812n, tx: "0x0e0783402b70aa9083e4d7940921d8faf6e12b483b8f9926c0862ac53b65995e", recorded: 962280n },
  { key: "recourse", block: 62051817n, tx: "0x42bdbc06aff0e064f697820ba862c97c8185058f31c62c35af53322eaaa01b5a", recorded: 1_002159n },
] as const;

const price6 = (v: bigint) => (Number(v) / 1e6).toFixed(6);

/**
 * The four values as a line: equal steps left to right (the order of the moments, not a time axis), the height is the
 * share price. Each point is a link to its transaction. Drawn only from the values the cards below show.
 */
function Chart({ values }: { values: readonly bigint[] }) {
  const W = 320;
  const H = 120;
  const padX = 22;
  const top = 26;
  const bottom = 22;
  const nums = values.map((v) => Number(v) / 1e6);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const x = (i: number) => padX + (i * (W - 2 * padX)) / (nums.length - 1);
  const y = (n: number) => top + (1 - (n - min) / span) * (H - top - bottom);
  const line = nums.map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(" ");
  const base = y(1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t.pool.history.chart} className="w-full max-w-[520px] overflow-visible">
      {/* 1.000000: the price of a share at the first deposit */}
      <line x1={padX - 10} x2={W - padX + 10} y1={base} y2={base} className="stroke-line" strokeWidth="1" strokeDasharray="3 4" />
      <text x={padX - 10} y={base + 16} className="fill-muted font-mono text-[9px]">
        1.000000
      </text>
      <path d={line} fill="none" className="stroke-ink-2" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      {POINTS.map((p, i) => {
        const drop = p.key === "default";
        const label = `${i + 1}. ${t.pool.history.points[p.key]}: ${price6(values[i])}`;
        return (
          <a key={p.key} href={txUrl(p.tx)} target="_blank" rel="noreferrer" aria-label={label} className="group focus-visible:outline-none">
            <title>{label}</title>
            {/* a larger invisible target for the pointer */}
            <circle cx={x(i)} cy={y(nums[i])} r="13" fill="transparent" />
            <circle
              cx={x(i)}
              cy={y(nums[i])}
              r="4.5"
              strokeWidth="2"
              className={`fill-surface transition-[r] group-hover:[r:6px] group-focus-visible:[r:6px] motion-reduce:transition-none ${drop ? "stroke-danger" : "stroke-primary"}`}
            />
            <text x={x(i)} y={drop ? y(nums[i]) + 16 : y(nums[i]) - 10} textAnchor="middle" className={`font-mono text-[9px] font-semibold ${drop ? "fill-danger" : "fill-ink-2"}`}>
              {i + 1}
            </text>
          </a>
        );
      })}
    </svg>
  );
}

/** /pool: the share price at each recorded moment, read from the chain at that block (archive read). */
export function ShareHistory() {
  const config = useConfig();
  const q = useQuery({
    queryKey: ["pool-history", POOL_ADDRESS],
    enabled: !!POOL_ADDRESS,
    staleTime: Infinity,
    retry: 1,
    queryFn: () =>
      Promise.all(
        POINTS.map((p) =>
          readContract(config, {
            address: POOL_ADDRESS!,
            abi: poolAbi,
            chainId: CHAIN.id,
            functionName: "convertToAssets",
            args: [ONE_SHARE],
            blockNumber: p.block,
          }),
        ),
      ),
  });
  const live = q.data;
  const recorded = q.isError;
  return (
    <section aria-labelledby="sharehistory" className="flex flex-col gap-4">
      <h2 id="sharehistory" className="text-[24px] font-semibold tracking-[-0.02em] sm:text-[26px]">
        {t.pool.history.title}
      </h2>
      {(live || recorded) && <Chart values={live ?? POINTS.map((p) => p.recorded)} />}
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4 lg:grid-cols-2">
        {POINTS.map((p, i) => {
          const v = live ? live[i] : recorded ? p.recorded : null;
          const drop = p.key === "default";
          return (
            <li
              key={p.key}
              className={`flex flex-col gap-1.5 rounded-control border px-4 py-3.5 ${drop ? "border-danger-line bg-danger-bg" : "border-line bg-surface-2"}`}
            >
              <span className={`text-[22px] font-semibold tabular-nums ${drop ? "text-danger" : ""}`}>{v !== null ? price6(v) : <Skel ch={8} />}</span>
              <span className="text-[14px] leading-snug text-ink-2">
                <span className="font-mono font-semibold text-muted">{i + 1}</span> {t.pool.history.points[p.key]}
              </span>
              <a className="link mt-auto text-[14px]" href={txUrl(p.tx)} target="_blank" rel="noreferrer">
                {t.pool.history.block(p.block.toString())} ↗
              </a>
            </li>
          );
        })}
      </ol>
      <p className="text-[14px] leading-relaxed text-muted">{recorded ? t.pool.history.recorded : t.pool.history.live}</p>
    </section>
  );
}
