"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { useConnect, useConnection, useConnectors, useDisconnect, useReadContract, useSwitchChain } from "wagmi";
import { t } from "@/i18n";
import { erc20Abi } from "@/lib/abi";
import { CHAIN, FAUCET_URL, MARKET_ADDRESS, USDC_ADDRESS } from "@/lib/config";
import { shortAddr, usdc } from "@/lib/format";
import { Button, Card, H2, Notice } from "./ui";

/** False during server render and hydration, true after: wallet state only exists in the browser. */
const noop = () => () => {};
function useMounted() {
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

function ConnectButtons() {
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
        <Button key={c.uid} onClick={() => connect({ connector: c, chainId: CHAIN.id })} disabled={pendingUid === c.uid}>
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
  const { isConnected, chainId } = useConnection();
  const { switchChain, isPending, error } = useSwitchChain();
  if (!mounted || !isConnected || chainId === CHAIN.id) return null;
  return (
    <div className="border-b border-warning/30 bg-warning/10">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
        <span>{t.wallet.wrongNetwork}</span>
        <div className="flex items-center gap-3">
          {error && <span className="text-danger">{t.wallet.switchFailed}</span>}
          <Button onClick={() => switchChain({ chainId: CHAIN.id })} disabled={isPending}>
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
