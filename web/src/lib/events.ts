import { pad, toEventSelector, toHex, type AbiEvent } from "viem";
import { EVENT_NAMES, marketAbi, type EventName } from "./abi";
import { LOGS_API, MARKET_ADDRESS, MARKET_DEPLOY_BLOCK } from "./config";

/** actor: the event's second indexed address (seller, buyer, funder, or Repaid's payer). */
export type StepTx = { hash: string; timestamp: number | null; actor: string | null };

const selectors = new Map<string, EventName>(
  marketAbi
    .filter((x): x is Extract<(typeof marketAbi)[number], { type: "event" }> => x.type === "event")
    .map((e) => [toEventSelector(e as AbiEvent).toLowerCase(), e.name as EventName]),
);

type ApiLog = { topics: string[]; transactionHash: string; timeStamp: string };

/**
 * Finds the transaction of each step of one receivable via Routescan's log API
 * (every lifecycle event has the id as its first indexed argument).
 */
export async function fetchSteps(id: bigint): Promise<Partial<Record<EventName, StepTx>>> {
  if (!MARKET_ADDRESS) return {};
  const idTopic = pad(toHex(id), { size: 32 }).toLowerCase();
  const params = new URLSearchParams({
    module: "logs",
    action: "getLogs",
    address: MARKET_ADDRESS,
    fromBlock: String(MARKET_DEPLOY_BLOCK),
    toBlock: "latest",
    topic1: idTopic,
  });
  const res = await fetch(`${LOGS_API}?${params}`);
  if (!res.ok) throw new Error(`logs API ${res.status}`);
  const body = (await res.json()) as { status: string; message: string; result: ApiLog[] | string };
  if (!Array.isArray(body.result)) return {}; // "No records found" comes back as status 0
  const out: Partial<Record<EventName, StepTx>> = {};
  for (const log of body.result) {
    if (log.topics[1]?.toLowerCase() !== idTopic) continue; // don't trust the API filter alone
    const name = selectors.get(log.topics[0]?.toLowerCase());
    if (name && EVENT_NAMES.includes(name) && !out[name]) {
      out[name] = {
        hash: log.transactionHash,
        timestamp: log.timeStamp ? Number(log.timeStamp) : null,
        actor: log.topics[2] ? `0x${log.topics[2].slice(-40)}` : null,
      };
    }
  }
  return out;
}
