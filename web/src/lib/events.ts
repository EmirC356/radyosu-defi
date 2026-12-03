import { decodeEventLog, pad, toEventSelector, toHex, type AbiEvent, type Hex } from "viem";
import { EVENT_NAMES, marketAbi, type EventName } from "./abi";
import { LOGS_API, MARKET_ADDRESS, MARKET_DEPLOY_BLOCK } from "./config";

/** actor: who acted, from the decoded event args (seller, buyer, investor, caller, or Repaid's payer). */
export type StepTx = { hash: string; timestamp: number | null; actor: string | null };

const selectors = new Map<string, EventName>(
  marketAbi
    .filter((x): x is Extract<(typeof marketAbi)[number], { type: "event" }> => x.type === "event")
    .map((e) => [toEventSelector(e as AbiEvent).toLowerCase(), e.name as EventName]),
);

type ApiLog = { topics: string[]; data: string; transactionHash: string; timeStamp: string };

/** The acting address of each lifecycle event, by its ABI argument name. */
function actorOf(log: ApiLog): string | null {
  try {
    const ev = decodeEventLog({ abi: marketAbi, topics: log.topics as [Hex, ...Hex[]], data: (log.data || "0x") as Hex });
    const a = ev.args as Record<string, unknown>;
    const who = { Registered: a.seller, Confirmed: a.buyer, Funded: a.investor, Defaulted: a.caller, Repaid: a.payer }[ev.eventName as EventName];
    return typeof who === "string" ? who : null;
  } catch {
    return null;
  }
}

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
    // Routescan sits behind a Cloudflare edge cache that can return a response from before the
    // latest step was indexed; a changing parameter gets a fresh answer.
    t: String(Date.now()),
  });
  const res = await fetch(`${LOGS_API}?${params}`, { cache: "no-store" });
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
        actor: actorOf(log),
      };
    }
  }
  return out;
}
