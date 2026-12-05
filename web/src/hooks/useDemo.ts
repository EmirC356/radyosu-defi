"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { waitForTransactionReceipt } from "@wagmi/core";
import { useCallback, useState } from "react";
import type { Address, Hash } from "viem";
import { useConfig } from "wagmi";
import { t } from "@/i18n";
import type { EventName } from "@/lib/abi";
import { CHAIN, MARKET_ADDRESS } from "@/lib/config";
import { usdc } from "@/lib/format";
import { saveTx } from "@/lib/txlog";
import type { TxState } from "./useTx";
import { announceTx } from "@/components/TxToast";

/** GET /api/demo: who plays the simulated buyer and funder, the face cap, and whether they can act. */
export type DemoStatus = {
  configured: boolean;
  buyer: Address | null;
  funder: Address | null;
  capUsdc: string;
  /** The live run's seller wallet; null when DEMO_SELLER_KEY is not set (the live run is then disabled). */
  seller: Address | null;
  wallets: null | {
    buyerUsdc: string;
    funderUsdc: string;
    funderAllowed: boolean;
    buyerGasOk: boolean;
    funderGasOk: boolean;
    sellerGasOk: boolean;
  };
  /** The pool demo (null when there is no pool): the demo participating institution and its demo deposits. */
  pool?: null | { address: Address; isDepositor: boolean; stepUsdc: string; extraUsdc: string };
};

export function useDemoStatus() {
  return useQuery({
    queryKey: ["demo-status"],
    queryFn: async (): Promise<DemoStatus> => {
      const res = await fetch("/api/demo", { cache: "no-store" });
      if (!res.ok) throw new Error(`demo status ${res.status}`);
      return res.json();
    },
    enabled: !!MARKET_ADDRESS,
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: 1,
  });
}

export type DemoStepName = "confirm" | "fund" | "repay";
const stepEvent: Record<DemoStepName, EventName> = { confirm: "Confirmed", fund: "Funded", repay: "Repaid" };

export type DemoReply =
  | { ok: true; hash: Hash; approveHash?: Hash; spend: string }
  | { ok: false; code: string; retryAfter?: string; error?: string };

export function demoErrorText(reply: Extract<DemoReply, { ok: false }>) {
  const base = t.demo.errors[reply.code] ?? t.demo.errors.rpc;
  if ((reply.code === "rate-limited" || reply.code === "busy") && reply.retryAfter) return `${base} ${t.demo.retryIn(reply.retryAfter)}`;
  if (reply.code === "would-revert" && reply.error) {
    const known = t.contractErrors[reply.error];
    return `${base} ${typeof known === "string" ? known : typeof known === "function" ? known("") : reply.error}`;
  }
  return base;
}

/**
 * One simulated step: the server signs with the team's demo wallet and returns the real hash;
 * the browser then waits for the receipt on the public RPC like any other transaction.
 */
export function useDemoStep() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const [state, setState] = useState<TxState & { sending?: boolean }>({ phase: "idle" });
  const reset = useCallback(() => setState({ phase: "idle" }), []);

  const run = useCallback(
    async (step: DemoStepName, id: bigint) => {
      setState({ phase: "checking", sending: true });
      let reply: DemoReply;
      try {
        const res = await fetch(`/api/demo/${step}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: id.toString() }),
        });
        reply = (await res.json().catch(() => ({ ok: false, code: "rpc" }))) as DemoReply;
      } catch {
        reply = { ok: false, code: "rpc" };
      }
      if (!reply.ok) {
        setState({ phase: "error", message: demoErrorText(reply) });
        queryClient.invalidateQueries({ queryKey: ["demo-status"] });
        return;
      }

      const approve = reply.approveHash ? { approveHash: reply.approveHash, approveAmount: BigInt(reply.spend) } : {};
      setState({ phase: "pending", hash: reply.hash, ...approve });
      try {
        const receipt = await waitForTransactionReceipt(config, { hash: reply.hash, chainId: CHAIN.id });
        if (receipt.status !== "success") {
          setState({ phase: "reverted", hash: reply.hash, ...approve });
          return;
        }
        saveTx(id, stepEvent[step], reply.hash);
        setState({ phase: "confirmed", hash: reply.hash, ...approve });
        announceTx(reply.hash);
        await queryClient.invalidateQueries();
      } catch (err) {
        setState({ phase: "error", hash: reply.hash, message: err instanceof Error ? err.message.split("\n")[0] : String(err) });
      }
    },
    [config, queryClient],
  );

  return { state, run, reset, busy: state.phase === "checking" || state.phase === "pending" };
}

/** "100 USDC" from the status' base-unit string. */
export const capText = (s?: DemoStatus) => (s ? usdc(BigInt(s.capUsdc)) : "");

export type PoolDemoStepName = "pool-deposit" | "pool-withdraw";
type PoolDemoReply = { ok: true; hash: Hash; approveHash?: Hash; amount: string } | Extract<DemoReply, { ok: false }>;

/**
 * The pool demo: the server has the team's demo participating institution deposit or withdraw a small fixed
 * amount and returns the real hash; the browser waits for the receipt like any other transaction.
 */
export function usePoolDemoStep() {
  const config = useConfig();
  const queryClient = useQueryClient();
  const [state, setState] = useState<TxState>({ phase: "idle" });
  const reset = useCallback(() => setState({ phase: "idle" }), []);

  const run = useCallback(
    async (step: PoolDemoStepName) => {
      setState({ phase: "checking" });
      let reply: PoolDemoReply;
      try {
        const res = await fetch(`/api/demo/${step}`, { method: "POST" });
        reply = (await res.json().catch(() => ({ ok: false, code: "rpc" }))) as PoolDemoReply;
      } catch {
        reply = { ok: false, code: "rpc" };
      }
      if (!reply.ok) {
        setState({ phase: "error", message: demoErrorText(reply) });
        queryClient.invalidateQueries({ queryKey: ["demo-status"] });
        return;
      }
      setState({ phase: "pending", hash: reply.hash });
      try {
        const receipt = await waitForTransactionReceipt(config, { hash: reply.hash, chainId: CHAIN.id });
        if (receipt.status !== "success") {
          setState({ phase: "reverted", hash: reply.hash });
          return;
        }
        setState({ phase: "confirmed", hash: reply.hash });
        announceTx(reply.hash);
        await queryClient.invalidateQueries();
      } catch (err) {
        setState({ phase: "error", hash: reply.hash, message: err instanceof Error ? err.message.split("\n")[0] : String(err) });
      }
    },
    [config, queryClient],
  );

  return { state, run, reset, busy: state.phase === "checking" || state.phase === "pending" };
}
