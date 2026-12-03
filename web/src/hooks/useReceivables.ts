"use client";

import { useQuery } from "@tanstack/react-query";
import { readContract, readContracts } from "@wagmi/core";
import { BaseError, ContractFunctionRevertedError } from "viem";
import { useConfig } from "wagmi";
import { marketAbi } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS } from "@/lib/config";
import { parseReceivable, type Receivable } from "@/lib/receivable";

const BATCH = 25;
const MAX_IDS = 5_000n;
const REFRESH_MS = 8_000;

/** A revert for an unused id counts as "no receivable"; any other failure (RPC down, ABI mismatch) is an error. */
function isRevert(err: unknown) {
  return err instanceof BaseError && !!err.walk((e) => e instanceof ContractFunctionRevertedError);
}

/**
 * Every receivable in the contract. There is no count function in the interface and the
 * public Fuji RPC caps eth_getLogs at 100 blocks, so ids are read in multicall batches
 * until the first unused one (assumption A2: ids are sequential, starting at 0 or 1).
 */
export function useReceivables() {
  const config = useConfig();
  return useQuery({
    queryKey: ["receivables", MARKET_ADDRESS],
    enabled: !!MARKET_ADDRESS,
    refetchInterval: REFRESH_MS,
    queryFn: async (): Promise<Receivable[]> => {
      const out: Receivable[] = [];
      for (let start = 0n; start < MAX_IDS; start += BigInt(BATCH)) {
        const ids = Array.from({ length: BATCH }, (_, i) => start + BigInt(i));
        const results = await readContracts(config, {
          allowFailure: true,
          contracts: ids.map((id) => ({
            address: MARKET_ADDRESS!,
            abi: marketAbi,
            functionName: "getReceivable",
            args: [id],
            chainId: CHAIN.id,
          })),
        });
        for (let i = 0; i < ids.length; i++) {
          const r = results[i];
          if (r.status === "failure" && !isRevert(r.error)) throw r.error;
          const parsed = r.status === "success" ? parseReceivable(ids[i], r.result) : null;
          if (parsed) out.push(parsed);
          else if (ids[i] > 0n) return out; // first unused id: done
        }
      }
      return out;
    },
  });
}

/** One receivable, or null if the id is unused. */
export function useReceivable(id: bigint | null) {
  const config = useConfig();
  return useQuery({
    queryKey: ["receivable", MARKET_ADDRESS, id?.toString()],
    enabled: !!MARKET_ADDRESS && id !== null,
    refetchInterval: REFRESH_MS,
    queryFn: async () => {
      try {
        const raw = await readContract(config, {
          address: MARKET_ADDRESS!,
          abi: marketAbi,
          functionName: "getReceivable",
          args: [id!],
          chainId: CHAIN.id,
        });
        return parseReceivable(id!, raw);
      } catch (err) {
        if (isRevert(err)) return null;
        throw err;
      }
    },
  });
}
