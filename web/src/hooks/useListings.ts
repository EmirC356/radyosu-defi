"use client";

import { useQuery } from "@tanstack/react-query";
import { getPublicClient, readContract } from "@wagmi/core";
import { hexToString } from "viem";
import { useConfig } from "wagmi";
import { CHAIN, LISTINGS_ADDRESS, MARKET_ADDRESS } from "@/lib/config";
import { readMarketplace } from "@/lib/listings";
import { registryAbi } from "@/lib/registryAbi.generated";

/** Registry + market + owner, read from the browser (the same reader the endpoint uses). Off without the setting. */
export function useMarketplace() {
  const config = useConfig();
  return useQuery({
    queryKey: ["marketplace", LISTINGS_ADDRESS, MARKET_ADDRESS],
    enabled: !!LISTINGS_ADDRESS && !!MARKET_ADDRESS,
    refetchInterval: 15_000,
    queryFn: () => readMarketplace(getPublicClient(config, { chainId: CHAIN.id }) as never),
  });
}

/** One receivable's listing, or null when it isn't listed. */
export function useListing(id: bigint | null) {
  const config = useConfig();
  return useQuery({
    queryKey: ["listing", LISTINGS_ADDRESS, id?.toString()],
    enabled: !!LISTINGS_ADDRESS && id !== null,
    refetchInterval: 15_000,
    queryFn: async () => {
      const [listed, country, sector, publishedBy, publishedAt] = await readContract(config, {
        address: LISTINGS_ADDRESS!,
        abi: registryAbi,
        chainId: CHAIN.id,
        functionName: "getListing",
        args: [id!],
      });
      return listed ? { buyerCountry: hexToString(country, { size: 2 }), sector: Number(sector), publishedBy, publishedAt: BigInt(publishedAt) } : null;
    },
  });
}
