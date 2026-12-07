"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { numberToHex, parseEther, UserRejectedRequestError, type EIP1193Provider } from "viem";
import { useBalance, useConnect, useConnection, useConnectors, useDisconnect, useReadContract, useSwitchChain } from "wagmi";
import { t } from "@/i18n";
import { erc20Abi } from "@/lib/abi";
import { CHAIN, DEFAULT_RPC_URL, EXPLORER_URL, FAUCET_URL, MARKET_ADDRESS, USDC_ADDRESS } from "@/lib/config";
import { shortAddr, usdc } from "@/lib/format";
import { Button, Card, Eyebrow, H2, Icon, Spinner } from "./ui";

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

/**
 * Connect buttons. `block`: full-width coral buttons for a card; otherwise compact, for the header.
 * With several EIP-6963 wallets each gets a button; the first is the coral one.
 */
export function ConnectButtons({ block = false }: { block?: boolean }) {
  const connectors = useConnectors();
  const { connect, isPending, error, variables } = useConnect();
  // Only the wallet that was clicked shows "connecting"; the others stay usable as a way out.
  const pendingUid = isPending ? (variables?.connector as { uid?: string } | undefined)?.uid : undefined;
  // EIP-6963 wallets have their own entry; the generic "Injected" one is only a fallback.
  const named = connectors.filter((c) => c.id !== "injected");
  const list = named.length ? named : connectors;
  const hasProvider = typeof window !== "undefined" && (named.length > 0 || "ethereum" in window);

  if (!hasProvider) {
    // No wallet in this browser. A card says so; the header keeps a quiet button and says it on click.
    if (block)
      return (
        <p className="text-[16px] leading-relaxed">
          <span className="font-semibold">{t.wallet.noWallet}</span> <span className="text-muted">{t.wallet.noWalletHelp}</span>
        </p>
      );
    return <NoWalletButton />;
  }
  return (
    <div className={`flex flex-wrap items-center gap-2 ${block ? "flex-col items-stretch" : "justify-end"}`}>
      {list.map((c, i) => (
        <Button
          key={c.uid}
          variant={i === 0 ? "primary" : "secondary"}
          size={block ? (i === 0 ? "lg" : "md") : "custom"}
          className={block ? "w-full" : "h-11 rounded-control px-5 text-[15px] font-semibold"}
          onClick={() => {
            justConnected = true;
            connect({ connector: c, chainId: CHAIN.id });
          }}
          disabled={pendingUid === c.uid}
        >
          {pendingUid === c.uid && <Spinner />}
          {pendingUid === c.uid ? t.wallet.connecting : list.length > 1 ? `${c.name}` : t.wallet.connect}
        </Button>
      ))}
      {error && (
        <span className={`flex w-full items-start gap-1.5 text-[14px] text-danger ${block ? "" : "justify-end text-right"}`}>
          <Icon name="x" size={16} className="mt-0.5" />
          {error.message.split("\n")[0]}
        </span>
      )}
    </div>
  );
}

/** Header, no browser wallet: a quiet "Connect wallet" button; the "no wallet found" message appears on click. */
function NoWalletButton() {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="secondary" size="custom" className="h-11 rounded-control px-5 text-[15px] font-semibold" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {t.wallet.connect}
      </Button>
      <div role="status" className="absolute right-0 top-full z-50 mt-2 w-[min(300px,calc(100vw-40px))]">
        {open && (
          <div className="rise rounded-control border border-line bg-surface p-4 text-[15px] leading-relaxed shadow-[0_12px_32px_-8px_rgba(0,0,0,.7)]">
            <p className="font-semibold">{t.wallet.noWallet}</p>
            <p className="text-muted">{t.wallet.noWalletHelp}</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Header widget: USDC balance, the address chip (teal dot = connected), disconnect. */
export function WalletButton() {
  const mounted = useMounted();
  const { address, isConnected } = useConnection();
  const { disconnect } = useDisconnect();
  const onFuji = useOnFuji();
  const balance = useUsdcBalance();

  if (!mounted) return <div className="h-11" />;
  if (!isConnected || !address) return <ConnectButtons />;
  const bal = onFuji && balance.data !== undefined ? usdc(balance.data) : null;
  const cut = bal ? bal.lastIndexOf(" ") : -1;
  return (
    <div className="flex items-center gap-2.5 text-[15px]">
      {bal && (
        <span className="hidden text-ink-2 sm:inline" title={t.wallet.balance(bal)}>
          <span className="font-semibold tabular-nums text-ink">{bal.slice(0, cut)}</span>
          {bal.slice(cut)}
        </span>
      )}
      <span className="inline-flex items-center gap-2 rounded-control border border-line bg-btn-2 px-3.5 py-2.5 font-mono text-[14px]">
        <span className={`h-2 w-2 rounded-full ${onFuji ? "bg-connected" : "bg-danger"}`} aria-hidden />
        <span className="sr-only">{onFuji ? t.wallet.connected : t.wallet.wrongNetworkTag}: </span>
        {shortAddr(address)}
      </span>
      <Button variant="ghost" className="text-[15px]" onClick={() => disconnect()}>
        {t.wallet.disconnect}
      </Button>
    </div>
  );
}

/** Red card under the header on every page while the wallet is on another network. */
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
    <div className="mx-auto w-full max-w-[600px] px-5 pt-6" role="alert">
      <section className="rise flex flex-col gap-4 rounded-card border border-danger-line bg-surface p-7">
        <p className="flex items-center gap-2.5 text-[15px] font-semibold text-danger">
          <Icon name="alert" size={22} strokeWidth={2} />
          {t.wallet.wrongNetworkTag}
        </p>
        <h2 className="text-[22px] font-semibold sm:text-[24px]">{t.wallet.wrongNetworkTitle}</h2>
        <p className="text-[17px] leading-relaxed text-ink-2">{t.wallet.wrongNetwork}</p>
        <Button onClick={fix} disabled={isPending}>
          {isPending && <Spinner />}
          {isPending ? t.wallet.switching : t.wallet.switchToFuji}
        </Button>
        {error && (
          <p className="flex items-start gap-1.5 text-[15px] text-danger">
            <Icon name="x" size={16} className="mt-1" />
            {t.wallet.switchFailed}
          </p>
        )}
      </section>
    </div>
  );
}

export function NotDeployed() {
  return (
    <Card className="space-y-3">
      <H2>{t.notDeployed.title}</H2>
      <p className="text-[16px] leading-relaxed text-ink-2">{t.notDeployed.body}</p>
      <p className="font-mono text-[13px] text-muted">{t.notDeployed.hint}</p>
    </Card>
  );
}

/** "Connect a wallet to start": the card a role page shows while no wallet is connected. */
export function ConnectCard({ body = t.wallet.connectBody }: { body?: string }) {
  return (
    <Card className="flex w-full max-w-[600px] flex-col gap-4">
      <Icon name="wallet" size={36} strokeWidth={1.6} />
      <h2 className="text-[22px] font-semibold sm:text-[24px]">{t.wallet.connectTitle}</h2>
      <p className="text-[17px] leading-relaxed text-ink-2">{body}</p>
      <ConnectButtons block />
      <p className="border-t border-line pt-4 text-[16px] leading-relaxed text-ink-2">
        {t.wallet.noWalletLive}{" "}
        <Link className="link font-semibold" href="/start#try">
          {t.liveRun.start} →
        </Link>
      </p>
    </Card>
  );
}

/**
 * Gate for screens: no contract → honest "not deployed" state; `needsWallet` → asks to
 * connect and to be on Fuji before showing children (the wrong-network card is the banner under the header).
 */
export function Gate({
  children,
  needsWallet = true,
  gated,
}: {
  children: ReactNode;
  needsWallet?: boolean;
  /** Shown under the connect card (or alone on the wrong network): the screen's SIMULATED box stays visible. */
  gated?: ReactNode;
}) {
  const mounted = useMounted();
  const { isConnected } = useConnection();
  const onFuji = useOnFuji();
  if (!MARKET_ADDRESS) return <NotDeployed />;
  if (!needsWallet) return <>{children}</>;
  if (!mounted) return null;
  if (!isConnected) return <><ConnectCard />{gated}</>;
  if (!onFuji) return <>{gated}</>;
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
    <section className="rise flex flex-col gap-4 rounded-card border border-warning-line bg-surface p-7" aria-live="polite">
      <p className="flex items-center gap-2.5 text-[15px] font-semibold text-warning">
        <Icon name="warning" size={22} strokeWidth={2} />
        {t.noGas.tag}
      </p>
      <h2 className="text-[22px] font-semibold sm:text-[24px]">{t.noGas.title}</h2>
      <p className="text-[17px] leading-relaxed text-ink-2">{t.noGas.body}</p>
      <ul className="list-disc space-y-1.5 pl-5 text-[16px] leading-relaxed text-ink-2">
        {t.noGas.need.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <div className="space-y-2">
        <Eyebrow>{t.noGas.address}</Eyebrow>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 break-all rounded-input border border-line bg-surface-2 px-3 py-2.5 font-mono text-[13px]">{address}</code>
          <Button variant="secondary" size="sm" onClick={() => navigator.clipboard?.writeText(address).then(() => setCopied(true))}>
            {copied && <Icon name="check" size={16} className="text-success" />}
            {copied ? t.noGas.copied : t.noGas.copy}
          </Button>
        </div>
      </div>
      <a className="link text-[18px] font-semibold" href={FAUCET_URL} target="_blank" rel="noreferrer">
        {t.noGas.open} ↗
      </a>
      <p className="text-[15px] leading-relaxed text-muted">{t.noGas.how}</p>
    </section>
  );
}

export function FaucetHint() {
  return (
    <p className="text-[15px] text-muted">
      {t.wallet.needFunds}{" "}
      <a className="link" href={FAUCET_URL} target="_blank" rel="noreferrer">
        {t.wallet.faucet} ↗
      </a>
    </p>
  );
}
