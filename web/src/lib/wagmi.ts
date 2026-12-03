import { createConfig, http, injected } from "wagmi";
import { CHAIN, RPC_URL } from "./config";

/**
 * Browser wallets only (Core, MetaMask, Rabby…, found through EIP-6963 or window.ethereum).
 * No WalletConnect: it needs a project id, i.e. an account, which we don't have.
 * Reads go through the public Fuji RPC, so lists load before a wallet is connected.
 */
export const wagmiConfig = createConfig({
  chains: [CHAIN],
  connectors: [injected()],
  multiInjectedProviderDiscovery: true,
  transports: { [CHAIN.id]: http(RPC_URL) },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
