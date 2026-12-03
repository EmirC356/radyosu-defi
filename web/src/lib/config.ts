import { avalancheFuji } from "viem/chains";
import { isAddress, zeroAddress, type Address } from "viem";

/** Avalanche Fuji testnet (chain 43113). The only chain this app talks to. */
export const CHAIN = avalancheFuji;

/** Optional RPC for browser reads (default: the public Fuji endpoint). */
export const RPC_URL = process.env.NEXT_PUBLIC_FUJI_RPC_URL?.trim() || undefined;

/** Market contract. Set NEXT_PUBLIC_MARKET_ADDRESS once it is deployed; until then the UI says so. */
const rawMarket = process.env.NEXT_PUBLIC_MARKET_ADDRESS?.trim() ?? "";
export const MARKET_ADDRESS: Address | null =
  isAddress(rawMarket) && rawMarket !== zeroAddress ? (rawMarket as Address) : null;

/** Test USDC of the hackathon's Fuji DEX sandbox. 6 decimals (checked on-chain, 3 Dec). */
export const USDC_ADDRESS: Address = "0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a";
export const USDC_DECIMALS = 6;
export const USDC_SYMBOL = "USDC";

export const EXPLORER_URL = "https://testnet.snowtrace.io";
export const txUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
export const addressUrl = (addr: string) => `${EXPLORER_URL}/address/${addr}`;

/** Hackathon faucet: test AVAX for gas plus test USDC in one claim. */
export const FAUCET_URL = "https://hackathon.4visiontalks.com/test#faucet";

/**
 * Etherscan-compatible log API (Routescan, which backs Snowtrace). Used only to find the
 * transaction hashes for the timeline: the public Fuji RPC limits eth_getLogs to 100 blocks.
 */
export const LOGS_API = "https://api.routescan.io/v2/network/testnet/evm/43113/etherscan/api";

/** Optional: block the market was deployed in, so log queries start there. */
const rawDeployBlock = process.env.NEXT_PUBLIC_MARKET_DEPLOY_BLOCK?.trim() ?? "";
export const MARKET_DEPLOY_BLOCK = /^\d+$/.test(rawDeployBlock) ? Number(rawDeployBlock) : 0;

/**
 * Optional: the team-controlled wallet that plays the buyer firm in the demo (simulated role).
 * When set, the seller form offers it as a one-click buyer address.
 */
const rawDemoBuyer = process.env.NEXT_PUBLIC_DEMO_BUYER?.trim() ?? "";
export const DEMO_BUYER: Address | null = isAddress(rawDemoBuyer) ? (rawDemoBuyer as Address) : null;
