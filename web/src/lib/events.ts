import { pad, toEventSelector, toHex, type AbiEvent } from "viem";
import { EVENT_NAMES, marketAbi, type EventName } from "./abi";
import { LOGS_API, MARKET_ADDRESS, MARKET_DEPLOY_BLOCK } from "./config";

export type StepTx = { hash: string; timestamp: number | null };

const selectors = new Map<string, EventName>(
  marketAbi
    .filter((x): x is Extract<(typeof marketAbi)[number], { type: "event" }> => x.type === "event")
    .map((e) => [toEventSelector(e as AbiEvent).toLowerCase(), e.name as EventName]),
);

type ApiLog = { topics: string[]; transactionHash: string; timeStamp: string };

/**
 * Finds the transaction of each step of one receivable via Routescan's log API
 * (assumption A3: the id is the first indexed event argument).
 */
export async function fetchSteps(id: bigint): Promise<Partial<Record<EventName, StepTx>>> {
  if (!MARKET_ADDRESS) return {};
  const params = new URLSearchParams({
    module: "logs",
    action: "getLogs",
    address: MARKET_ADDRESS,
    fromBlock: String(MARKET_DEPLOY_BLOCK),
    toBlock: "latest",
    topic1: pad(toHex(id), { size: 32 }),
  });
  const res = await fetch(`${LOGS_API}?${params}`);
  if (!res.ok) throw new Error(`logs API ${res.status}`);
  const body = (await res.json()) as { status: string; message: string; result: ApiLog[] | string };
  if (!Array.isArray(body.result)) return {}; // "No records found" comes back as status 0
  const out: Partial<Record<EventName, StepTx>> = {};
  for (const log of body.result) {
    const name = selectors.get(log.topics[0]?.toLowerCase());
    if (name && EVENT_NAMES.includes(name) && !out[name]) {
      out[name] = { hash: log.transactionHash, timestamp: log.timeStamp ? Number(log.timeStamp) : null };
    }
  }
  return out;
}
