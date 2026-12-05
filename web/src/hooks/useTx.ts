"use client";

import { useQueryClient } from "@tanstack/react-query";
import { readContract, simulateContract, waitForTransactionReceipt, writeContract } from "@wagmi/core";
import { useCallback, useState } from "react";
import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, type Hash, type TransactionReceipt } from "viem";
import { useConfig, useConnection } from "wagmi";
import { t } from "@/i18n";
import { erc20Abi, marketAbi } from "@/lib/abi";
import { CHAIN, LISTINGS_ADDRESS, MARKET_ADDRESS, POOL_ADDRESS, USDC_ADDRESS } from "@/lib/config";
import { poolAbi } from "@/lib/poolAbi.generated";
import { registryAbi } from "@/lib/registryAbi.generated";
import { usdc } from "@/lib/format";
import { announceTx } from "@/components/TxToast";

type MarketWrite =
  | { functionName: "register"; args: readonly [`0x${string}`, `0x${string}`, bigint, bigint, number] }
  | { functionName: "confirm" | "fund" | "repay" | "markDefaulted"; args: readonly [bigint] };

/** PeshinPool writes (ERC-4626): deposit(assets, receiver), withdraw(assets, receiver, owner). */
type PoolWrite =
  | { to: "pool"; functionName: "deposit"; args: readonly [bigint, `0x${string}`] }
  | { to: "pool"; functionName: "withdraw"; args: readonly [bigint, `0x${string}`, `0x${string}`] };

/** ListingRegistry writes (marketplace): list with two self-declared labels, or remove. Never spends USDC. */
type ListingsWrite =
  | { to: "listings"; functionName: "publish"; args: readonly [bigint, `0x${string}`, number] }
  | { to: "listings"; functionName: "unpublish"; args: readonly [bigint] };

export type TxPhase =
  | "idle"
  | "checking"
  | "approve-wallet"
  | "approve-pending"
  | "wallet"
  | "pending"
  | "confirmed"
  | "rejected"
  | "reverted"
  | "would-revert"
  | "insufficient"
  | "error";

export type TxState = {
  phase: TxPhase;
  /** Set when the action needs a USDC approve first. */
  approveAmount?: bigint;
  approveHash?: Hash;
  hash?: Hash;
  message?: string;
};

const BUSY: TxPhase[] = ["checking", "approve-wallet", "approve-pending", "wallet", "pending"];

function isUserRejection(err: unknown) {
  if (err instanceof BaseError && err.walk((e) => e instanceof UserRejectedRequestError)) return true;
  const code = (err as { code?: number })?.code;
  return code === 4001;
}

/** Custom contract errors become a sentence from the strings file; anything else keeps viem's short message. */
function errMessage(err: unknown) {
  if (err instanceof BaseError) {
    const revert = err.walk((e) => e instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    const name = revert?.data?.errorName;
    const known = name ? t.contractErrors[name as keyof typeof t.contractErrors] : undefined;
    if (known) return typeof known === "function" ? known(String(revert?.data?.args?.[0] ?? "")) : known;
    return err.shortMessage || err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

/**
 * One guided transaction: optional USDC approve (skipped if the allowance is enough),
 * then a simulated and sent market call, with every state a user can hit.
 */
export function useTx() {
  const config = useConfig();
  const { address } = useConnection();
  const queryClient = useQueryClient();
  const [state, setState] = useState<TxState>({ phase: "idle" });

  const reset = useCallback(() => setState({ phase: "idle" }), []);

  const run = useCallback(
    async (opts: {
      call: MarketWrite | PoolWrite | ListingsWrite;
      /** USDC the target contract will pull from the sender; "quote" reads the funding price from quote(id). */
      spend?: bigint | "quote";
      onConfirmed?: (receipt: TransactionReceipt) => void;
    }) => {
      if (!MARKET_ADDRESS || !address) return;
      const market = MARKET_ADDRESS;
      const toPool = "to" in opts.call && opts.call.to === "pool";
      const toListings = "to" in opts.call && opts.call.to === "listings";
      if (toPool && !POOL_ADDRESS) return;
      if (toListings && !LISTINGS_ADDRESS) return;
      // The contract called, which is also the USDC spender: the market, or the pool for deposits.
      const target = toPool
        ? { address: POOL_ADDRESS!, abi: poolAbi }
        : toListings
          ? { address: LISTINGS_ADDRESS!, abi: registryAbi }
          : { address: market, abi: marketAbi };
      setState({ phase: "checking" });

      try {
        const spend =
          opts.spend === "quote"
            ? (await readContract(config, { address: market, abi: marketAbi, functionName: "quote", args: [opts.call.args[0] as bigint], chainId: CHAIN.id }))[0]
            : opts.spend;
        setState({ phase: "checking", approveAmount: spend });

        // 1. USDC balance and allowance
        if (spend && spend > 0n) {
          const [balance, allowance] = await Promise.all([
            readContract(config, { address: USDC_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [address], chainId: CHAIN.id }),
            readContract(config, { address: USDC_ADDRESS, abi: erc20Abi, functionName: "allowance", args: [address, target.address], chainId: CHAIN.id }),
          ]);
          if (balance < spend) {
            setState({ phase: "insufficient", approveAmount: spend, message: t.tx.insufficient(usdc(spend), usdc(balance)) });
            return;
          }
          if (allowance < spend) {
            setState({ phase: "approve-wallet", approveAmount: spend });
            const approveHash = await writeContract(config, {
              address: USDC_ADDRESS,
              abi: erc20Abi,
              functionName: "approve",
              args: [target.address, spend],
              chainId: CHAIN.id,
            });
            setState({ phase: "approve-pending", approveAmount: spend, approveHash });
            const r = await waitForTransactionReceipt(config, { hash: approveHash, chainId: CHAIN.id });
            if (r.status !== "success") {
              setState({ phase: "reverted", approveAmount: spend, approveHash, hash: approveHash });
              return;
            }
          }
        }

        // 2. Dry run, so a call that would fail never reaches the wallet
        // (The call is a union of market functions; the cast keeps wagmi's generics out of the way.)
        const { to: _to, ...call } = { to: undefined, ...opts.call }; // eslint-disable-line @typescript-eslint/no-unused-vars
        const params = { ...target, account: address, chainId: CHAIN.id, ...call } as never;
        try {
          await simulateContract(config, params);
        } catch (err) {
          setState((s) => ({ ...s, phase: "would-revert", message: errMessage(err) }));
          return;
        }

        // 3. Send and wait
        setState((s) => ({ ...s, phase: "wallet" }));
        const hash: Hash = await writeContract(config, params);
        setState((s) => ({ ...s, phase: "pending", hash }));
        const receipt = await waitForTransactionReceipt(config, { hash, chainId: CHAIN.id });
        if (receipt.status !== "success") {
          setState((s) => ({ ...s, phase: "reverted", hash }));
          return;
        }
        setState((s) => ({ ...s, phase: "confirmed", hash }));
        announceTx(hash);
        opts.onConfirmed?.(receipt);
        await queryClient.invalidateQueries();
      } catch (err) {
        if (isUserRejection(err)) setState((s) => ({ ...s, phase: "rejected" }));
        else setState((s) => ({ ...s, phase: "error", message: errMessage(err) }));
      }
    },
    [address, config, queryClient],
  );

  return { state, run, reset, busy: BUSY.includes(state.phase) };
}
