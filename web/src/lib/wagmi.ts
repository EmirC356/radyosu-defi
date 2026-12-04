import { createConfig, fallback, http, injected } from "wagmi";
import { CHAIN, RPC_URLS } from "./config";

/**
 * Browser wallets only (Core, MetaMask, Rabby…, found through EIP-6963 or window.ethereum).
 * No WalletConnect: it needs a project id, i.e. an account, which we don't have.
 * Reads go through public Fuji RPCs (primary, then a fallback), so lists load before a wallet is connected.
 */
export const wagmiConfig = createConfig({
  chains: [CHAIN],
  connectors: [injected()],
  multiInjectedProviderDiscovery: true,
  transports: { [CHAIN.id]: fallback(RPC_URLS.map((u) => http(u))) },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
