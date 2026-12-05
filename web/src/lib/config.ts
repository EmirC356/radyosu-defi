import { avalancheFuji } from "viem/chains";
import { isAddress, zeroAddress, type Address } from "viem";

/** Avalanche Fuji testnet (chain 43113). The only chain this app talks to. */
export const CHAIN = avalancheFuji;

/** Default public Fuji endpoint (Avalanche's own). */
export const DEFAULT_RPC_URL = "https://api.avax-test.network/ext/bc/C/rpc";
/**
 * Second public Fuji endpoint, used when the first fails. Checked 4 Dec: eth_chainId 0xa869 (43113),
 * eth_call works, CORS open (access-control-allow-origin: *).
 */
export const DEFAULT_FALLBACK_RPC_URL = "https://avalanche-fuji-c-chain-rpc.publicnode.com";

/** "none" turns the fallback off (local fork tests must never fall through to the real Fuji). */
export function rpcList(primary?: string, fallback?: string): string[] {
  const p = primary?.trim() || DEFAULT_RPC_URL;
  const f = fallback?.trim() === "none" ? "" : fallback?.trim() || DEFAULT_FALLBACK_RPC_URL;
  return f && f !== p ? [p, f] : [p];
}

/** Browser reads and wallet-less calls: primary, then fallback. */
export const RPC_URLS = rpcList(process.env.NEXT_PUBLIC_FUJI_RPC_URL, process.env.NEXT_PUBLIC_FUJI_RPC_FALLBACK_URL);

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

/** PeshinPool (ERC-4626 vault). Unset → the /pool page and its nav link don't exist. */
const rawPool = process.env.NEXT_PUBLIC_POOL_ADDRESS?.trim() ?? "";
export const POOL_ADDRESS: Address | null = isAddress(rawPool) && rawPool !== zeroAddress ? (rawPool as Address) : null;
/** Pool shares have 12 decimals (6 USDC decimals + the 6-decimal inflation-attack offset). */
export const POOL_SHARE_DECIMALS = 12;

/**
 * Optional: the team-controlled wallet that plays the buyer firm in the demo (simulated role).
 * When set, the seller form offers it as a one-click buyer address.
 */
const rawDemoBuyer = process.env.NEXT_PUBLIC_DEMO_BUYER?.trim() ?? "";
export const DEMO_BUYER: Address | null = isAddress(rawDemoBuyer) ? (rawDemoBuyer as Address) : null;

/**
 * ListingRegistry (marketplace). The one switch for the whole marketplace: unset → /marketplace and /api/marketplace
 * are 404s, there is no nav link, no listing controls, no mock 9 and no sample labels; the site is as at the
 * pre-marketplace tag.
 */
const rawListings = process.env.NEXT_PUBLIC_LISTINGS_ADDRESS?.trim() ?? "";
export const LISTINGS_ADDRESS: Address | null =
  isAddress(rawListings) && rawListings !== zeroAddress ? (rawListings as Address) : null;
