"use client";

import { useQuery } from "@tanstack/react-query";
import { readContract } from "@wagmi/core";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import { CHAIN, POOL_ADDRESS, txUrl } from "@/lib/config";
import { poolAbi } from "@/lib/poolAbi.generated";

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
      <p className="text-[16px] leading-relaxed text-ink-2">{t.pool.history.lead}</p>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-4">
        {POINTS.map((p, i) => {
          const v = live ? live[i] : recorded ? p.recorded : null;
          const drop = p.key === "default";
          return (
            <li
              key={p.key}
              className={`flex flex-col gap-1.5 rounded-control border px-4 py-3.5 ${drop ? "border-danger-line bg-danger-bg" : "border-line bg-surface-2"}`}
            >
              <span className={`text-[22px] font-semibold tabular-nums ${drop ? "text-danger" : ""}`}>{v !== null ? price6(v) : "…"}</span>
              <span className="text-[14px] leading-snug text-ink-2">{t.pool.history.points[p.key]}</span>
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
