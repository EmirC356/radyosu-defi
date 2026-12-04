"use client";

import { useQuery } from "@tanstack/react-query";
import { readContract, readContracts } from "@wagmi/core";
import { useConfig } from "wagmi";
import { erc20Abi, marketAbi } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS, POOL_ADDRESS, USDC_ADDRESS } from "@/lib/config";
import { poolAbi } from "@/lib/poolAbi.generated";
import { parseReceivable, type Receivable } from "@/lib/receivable";

const ONE_SHARE = 10n ** 12n; // shares have 12 decimals
const pool = () => ({ address: POOL_ADDRESS!, abi: poolAbi, chainId: CHAIN.id }) as const;

export type Exposure = { r: Receivable; value: bigint };

/** Pool-wide numbers and the receivables it tracks (INTERFACE.md → PeshinPool → Reads). */
export function usePoolState() {
  const config = useConfig();
  return useQuery({
    queryKey: ["pool", POOL_ADDRESS],
    enabled: !!POOL_ADDRESS && !!MARKET_ADDRESS,
    refetchInterval: 8_000,
    queryFn: async () => {
      const [nav, idle, supply, sharePrice, active, maxInvoiceBps, maxBuyerBps, maxTenor] = await readContracts(config, {
        allowFailure: false,
        contracts: [
          { ...pool(), functionName: "totalAssets" },
          { ...pool(), functionName: "idleAssets" },
          { ...pool(), functionName: "totalSupply" },
          { ...pool(), functionName: "convertToAssets", args: [ONE_SHARE] },
          { ...pool(), functionName: "activeInvoices" },
          { ...pool(), functionName: "maxInvoiceBps" },
          { ...pool(), functionName: "maxBuyerBps" },
          { ...pool(), functionName: "maxTenor" },
        ],
      });
      const ids = [...(active as readonly bigint[])];
      const per = ids.length
        ? await readContracts(config, {
            allowFailure: false,
            contracts: ids.flatMap((id) => [
              { address: MARKET_ADDRESS!, abi: marketAbi, chainId: CHAIN.id, functionName: "getReceivable", args: [id] } as const,
              { ...pool(), functionName: "invoiceValue", args: [id] } as const,
            ]),
          })
        : [];
      const exposures: Exposure[] = [];
      ids.forEach((id, i) => {
        const r = parseReceivable(id, per[2 * i] as never);
        if (r) exposures.push({ r, value: per[2 * i + 1] as bigint });
      });
      return {
        nav: nav as bigint,
        idle: idle as bigint,
        supply: supply as bigint,
        sharePrice: sharePrice as bigint,
        exposures,
        maxInvoiceBps: Number(maxInvoiceBps),
        maxBuyerBps: Number(maxBuyerBps),
        maxTenorDays: Number(maxTenor as bigint) / 86_400,
      };
    },
  });
}

/** The connected wallet's standing in the pool. */
export function usePoolAccount(address?: `0x${string}`) {
  const config = useConfig();
  return useQuery({
    queryKey: ["pool-account", POOL_ADDRESS, address],
    enabled: !!POOL_ADDRESS && !!address,
    refetchInterval: 8_000,
    queryFn: async () => {
      const [isDepositor, shares, maxWithdraw, usdcBalance] = await readContracts(config, {
        allowFailure: false,
        contracts: [
          { ...pool(), functionName: "isDepositor", args: [address!] },
          { ...pool(), functionName: "balanceOf", args: [address!] },
          { ...pool(), functionName: "maxWithdraw", args: [address!] },
          { address: USDC_ADDRESS, abi: erc20Abi, chainId: CHAIN.id, functionName: "balanceOf", args: [address!] },
        ],
      });
      const worth = (shares as bigint) > 0n ? await readContract(config, { ...pool(), functionName: "convertToAssets", args: [shares as bigint] }) : 0n;
      return { isDepositor: isDepositor as boolean, shares: shares as bigint, worth, maxWithdraw: maxWithdraw as bigint, usdcBalance: usdcBalance as bigint };
    },
  });
}
