import type { EventName } from "./abi";
import { MARKET_ADDRESS } from "./config";

/**
 * Transaction hashes this browser sent, kept in localStorage. Only a fallback for the
 * timeline when the log API is slow or down; every hash is a real transaction.
 */
const key = (id: bigint, step: EventName) => `rf:tx:${MARKET_ADDRESS?.toLowerCase()}:${id}:${step}`;

export function saveTx(id: bigint, step: EventName, hash: string) {
  try {
    localStorage.setItem(key(id, step), hash);
  } catch {
    /* storage unavailable: nothing to do */
  }
}

export function loadTx(id: bigint, step: EventName): string | null {
  try {
    return localStorage.getItem(key(id, step));
  } catch {
    return null;
  }
}
