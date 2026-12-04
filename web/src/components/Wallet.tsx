"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { numberToHex, parseEther, UserRejectedRequestError, type EIP1193Provider } from "viem";
import { useBalance, useConnect, useConnection, useConnectors, useDisconnect, useReadContract, useSwitchChain } from "wagmi";
import { t } from "@/i18n";
import { erc20Abi } from "@/lib/abi";
import { CHAIN, DEFAULT_RPC_URL, EXPLORER_URL, FAUCET_URL, MARKET_ADDRESS, USDC_ADDRESS } from "@/lib/config";
import { shortAddr, usdc } from "@/lib/format";
import { Button, Card, H2, Notice } from "./ui";

/** What a wallet needs to add Fuji when it doesn't know it (EIP-3085). */
const FUJI_PARAMS = {
  chainId: numberToHex(CHAIN.id),
  chainName: "Avalanche Fuji C-Chain",
  nativeCurrency: { name: "Avalanche", symbol: "AVAX", decimals: 18 },
  rpcUrls: [DEFAULT_RPC_URL],
  blockExplorerUrls: [EXPLORER_URL],
};

const isRejection = (err: unknown) =>
  (err as { code?: number })?.code === 4001 ||
  (err instanceof Error && "walk" in err && !!(err as unknown as { walk: (f: (e: unknown) => boolean) => unknown }).walk((e) => e instanceof UserRejectedRequestError));

/**
 * Switch the wallet to Fuji, adding the network first if the wallet doesn't know it. wagmi already adds it on
 * error 4902 (MetaMask); some wallets report an unknown chain with another code, so on any non-rejection
 * failure we add it ourselves (wallet_addEthereumChain, which also switches in MetaMask and Core) and switch again.
 */
export async function ensureFuji(
  provider: EIP1193Provider | undefined,
  switchChain: (args: { chainId: number; addEthereumChainParameter?: object }) => Promise<unknown>,
) {
  try {
    await switchChain({ chainId: CHAIN.id, addEthereumChainParameter: FUJI_PARAMS });
  } catch (err) {
    if (isRejection(err) || !provider) throw err;
    await provider.request({ method: "wallet_addEthereumChain", params: [FUJI_PARAMS] } as never);
    await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: FUJI_PARAMS.chainId }] } as never);
  }
}

/** Set when the visitor clicks a connect button, so the network fix runs once right after, never on page load. */
let justConnected = false;

/** False during server render and hydration, true after: wallet state only exists in the browser. */
const noop = () => () => {};
/** False during SSR and hydration, true after: gate anything that depends on the wallet. */
export function useMounted() {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function useOnFuji() {
  const { isConnected, chainId } = useConnection();
  return isConnected && chainId === CHAIN.id;
}

export function useUsdcBalance() {
  const { address } = useConnection();
  return useReadContract({
    address: USDC_ADDRESS,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: CHAIN.id,
    query: { enabled: !!address, refetchInterval: 8_000 },
  });
}

export function ConnectButtons() {
  const connectors = useConnectors();
  const { connect, isPending, error, variables } = useConnect();
  // Only the wallet that was clicked shows "connecting"; the others stay usable as a way out.
  const pendingUid = isPending ? (variables?.connector as { uid?: string } | undefined)?.uid : undefined;
  // EIP-6963 wallets have their own entry; the generic "Injected" one is only a fallback.
  const named = connectors.filter((c) => c.id !== "injected");
  const list = named.length ? named : connectors;
  const hasProvider = typeof window !== "undefined" && (named.length > 0 || "ethereum" in window);

  if (!hasProvider) {
    return (
      <div className="text-right text-sm">
        <p className="font-medium">{t.wallet.noWallet}</p>
        <p className="text-muted">{t.wallet.noWalletHelp}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {list.map((c) => (
        <Button
          key={c.uid}
          variant="secondary"
          onClick={() => {
            justConnected = true;
            connect({ connector: c, chainId: CHAIN.id });
          }}
          disabled={pendingUid === c.uid}
        >
          {pendingUid === c.uid ? t.wallet.connecting : list.length > 1 ? `${c.name}` : t.wallet.connect}
        </Button>
      ))}
      {error && <span className="w-full text-right text-xs text-danger">{error.message.split("\n")[0]}</span>}
    </div>
  );
}

/** Header widget: connect, address, USDC balance, disconnect. */
export function WalletButton() {
  const mounted = useMounted();
  const { address, isConnected } = useConnection();
  const { disconnect } = useDisconnect();
  const onFuji = useOnFuji();
  const balance = useUsdcBalance();

  if (!mounted) return <div className="h-9" />;
  if (!isConnected || !address) return <ConnectButtons />;
  return (
    <div className="flex items-center gap-3 text-sm">
      {onFuji && balance.data !== undefined && <span className="text-muted">{t.wallet.balance(usdc(balance.data))}</span>}
      <span className="rounded-card border border-line bg-surface px-3 py-1.5 font-mono">{shortAddr(address)}</span>
      <Button variant="ghost" onClick={() => disconnect()}>
        {t.wallet.disconnect}
      </Button>
    </div>
  );
}

/** Full-width banner shown on every page while the wallet is on another network. */
export function NetworkBanner() {
  const mounted = useMounted();
  const { isConnected, chainId, connector } = useConnection();
  const { switchChainAsync } = useSwitchChain();
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  const wrong = mounted && isConnected && chainId !== CHAIN.id;

  async function fix() {
    setState("pending");
    try {
      const provider = (await connector?.getProvider()) as EIP1193Provider | undefined;
      await ensureFuji(provider, switchChainAsync as never);
      setState("idle");
    } catch {
      setState("failed");
    }
  }

  // Right after a connect on the wrong network (wagmi's own switch failed or the wallet ignored it), try once more.
  const tried = useRef(false);
  useEffect(() => {
    if (wrong && justConnected && !tried.current) {
      tried.current = true;
      justConnected = false;
      void fix(); // one wallet prompt, right after a user click
    }
  });

  if (!wrong) return null;
  const isPending = state === "pending";
  const error = state === "failed";
  return (
    <div className="border-b border-warning/30 bg-warning/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>{t.wallet.wrongNetwork}</span>
        <div className="flex items-center gap-3">
          {error && <span className="text-danger">{t.wallet.switchFailed}</span>}
          <Button onClick={fix} disabled={isPending}>
            {isPending ? t.wallet.switching : t.wallet.switchToFuji}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function NotDeployed() {
  return (
    <Card>
      <H2>{t.notDeployed.title}</H2>
      <p className="mt-2 text-sm text-muted">{t.notDeployed.body}</p>
      <p className="mt-3 font-mono text-xs text-muted">{t.notDeployed.hint}</p>
    </Card>
  );
}

/**
 * Gate for screens: no contract → honest "not deployed" state; `needsWallet` → asks to
 * connect and to be on Fuji before showing children.
 */
export function Gate({ children, needsWallet = true }: { children: ReactNode; needsWallet?: boolean }) {
  const mounted = useMounted();
  const { isConnected } = useConnection();
  const onFuji = useOnFuji();
  if (!MARKET_ADDRESS) return <NotDeployed />;
  if (!needsWallet) return <>{children}</>;
  if (!mounted) return null;
  if (!isConnected)
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm">{t.wallet.connectFirst}</p>
        <ConnectButtons />
      </Card>
    );
  if (!onFuji) return <Notice tone="warning">{t.wallet.wrongNetwork}</Notice>;
  return <>{children}</>;
}

/** Under this much AVAX a visitor can't pay for a few transactions. */
const MIN_GAS = parseEther("0.005");

/**
 * Connected on Fuji with (almost) no test AVAX: say what is needed, where to get it, and how to come back.
 * Re-checks the balance every few seconds and disappears by itself.
 */
export function NoGasPanel() {
  const mounted = useMounted();
  const { address } = useConnection();
  const onFuji = useOnFuji();
  const bal = useBalance({ address, chainId: CHAIN.id, query: { enabled: onFuji && !!address, refetchInterval: 6_000 } });
  const [copied, setCopied] = useState(false);
  if (!mounted || !onFuji || !address || bal.data === undefined || bal.data.value >= MIN_GAS) return null;
  return (
    <section className="rounded-card border border-warning/40 bg-warning/[0.06] p-5" aria-live="polite">
      <h2 className="font-semibold">{t.noGas.title}</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted">{t.noGas.body}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
        {t.noGas.need.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
        <span className="text-muted">{t.noGas.address}:</span>
        <code className="break-all rounded bg-surface-2 px-2 py-1 font-mono text-xs">{address}</code>
        <Button
          variant="secondary"
          className="px-3 py-1 text-xs"
          onClick={() => navigator.clipboard?.writeText(address).then(() => setCopied(true))}
        >
          {copied ? t.noGas.copied : t.noGas.copy}
        </Button>
        <a className="rounded-card bg-primary px-4 py-2 font-medium text-primary-fg hover:brightness-110" href={FAUCET_URL} target="_blank" rel="noreferrer">
          {t.noGas.open} ↗
        </a>
      </div>
      <p className="mt-3 text-xs text-muted">{t.noGas.how}</p>
    </section>
  );
}

export function FaucetHint() {
  return (
    <p className="text-xs text-muted">
      {t.wallet.needFunds}{" "}
      <a className="text-primary underline" href={FAUCET_URL} target="_blank" rel="noreferrer">
        {t.wallet.faucet}
      </a>
    </p>
  );
}
