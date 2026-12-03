"use client";

import { useQuery } from "@tanstack/react-query";
import { readContract, readContracts } from "@wagmi/core";
import { useConfig } from "wagmi";
import { marketAbi } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS } from "@/lib/config";
import { parseReceivable, type Receivable } from "@/lib/receivable";

const REFRESH_MS = 8_000;
const BATCH = 100;

const market = () => ({ address: MARKET_ADDRESS!, abi: marketAbi, chainId: CHAIN.id }) as const;

/** Every receivable: ids run from 1 to nextId() - 1, read in multicall batches. */
export function useReceivables() {
  const config = useConfig();
  return useQuery({
    queryKey: ["receivables", MARKET_ADDRESS],
    enabled: !!MARKET_ADDRESS,
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<Receivable[]> => {
      const next = await readContract(config, { ...market(), functionName: "nextId" });
      const out: Receivable[] = [];
      for (let start = 1n; start < next; start += BigInt(BATCH)) {
        const ids: bigint[] = [];
        for (let id = start; id < next && id < start + BigInt(BATCH); id++) ids.push(id);
        const results = await readContracts(config, {
          allowFailure: false,
          contracts: ids.map((id) => ({ ...market(), functionName: "getReceivable", args: [id] }) as const),
        });
        results.forEach((raw, i) => {
          const r = parseReceivable(ids[i], raw);
          if (r) out.push(r);
        });
      }
      return out;
    },
  });
}

/** One receivable, or null if the id is unknown (the contract returns zeros, it doesn't revert). */
export function useReceivable(id: bigint | null) {
  const config = useConfig();
  return useQuery({
    queryKey: ["receivable", MARKET_ADDRESS, id?.toString()],
    enabled: !!MARKET_ADDRESS && id !== null,
    refetchInterval: REFRESH_MS,
    queryFn: async () => parseReceivable(id!, await readContract(config, { ...market(), functionName: "getReceivable", args: [id!] })),
  });
}

/** Market-wide settings the UI needs for display: current fee rate and default grace period. */
export function useMarketParams() {
  const config = useConfig();
  return useQuery({
    queryKey: ["marketParams", MARKET_ADDRESS],
    enabled: !!MARKET_ADDRESS,
    staleTime: 60_000,
    queryFn: async () => {
      const [feeBps, gracePeriod] = await readContracts(config, {
        allowFailure: false,
        contracts: [
          { ...market(), functionName: "feeBps" },
          { ...market(), functionName: "gracePeriod" },
        ],
      });
      return { feeBps: Number(feeBps), gracePeriod: BigInt(gracePeriod) };
    },
  });
}

/** Whether a wallet is on the market's funder allowlist (fund reverts otherwise). */
export function useIsFunder(address?: `0x${string}`) {
  const config = useConfig();
  return useQuery({
    queryKey: ["isFunder", MARKET_ADDRESS, address],
    enabled: !!MARKET_ADDRESS && !!address,
    staleTime: 30_000,
    queryFn: () => readContract(config, { ...market(), functionName: "isFunderAllowed", args: [address!] }),
  });
}
