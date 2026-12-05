// Checks that the MCP endpoint's pool_summary lists the same pool receivables as the /pool page, at the same block.
// The page's rule (components/Pool.tsx, Exposures): every receivable on the market whose investor is the pool, newest
// first, with its value in NAV from invoiceValue() for the ids still in activeInvoices() and 0 for the rest. This
// script applies that rule on its own, straight from the chain, at the block pool_summary reports, and compares.
// Read-only: no wallet, no key.
//   node scripts/mcp-pool-check.mjs http://localhost:3200      (exit code 1 on any difference)
import { createPublicClient, http } from "viem";
import { avalancheFuji } from "viem/chains";
import { marketAbi } from "../src/lib/marketAbi.generated.ts";
import { poolAbi } from "../src/lib/poolAbi.generated.ts";

const base = process.argv[2] || "http://localhost:3200";
const rpc = process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
const STATUS = ["None", "Registered", "Confirmed", "Funded", "Repaid", "Defaulted"];

/** One tools/call over Streamable HTTP; the reply is JSON or a server-sent event. */
async function callTool(name, args = {}) {
  const res = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const text = await res.text();
  const json = text.trimStart().startsWith("{") ? text : text.split("\n").filter((l) => l.startsWith("data:")).map((l) => l.slice(5)).join("");
  const msg = JSON.parse(json);
  if (msg.error) throw new Error(`${name}: ${JSON.stringify(msg.error)}`);
  return JSON.parse(msg.result.content[0].text);
}

const tool = await callTool("pool_summary");
const blockNumber = BigInt(tool.provenance.block_number);
const { market, pool } = tool.provenance.contracts;

const client = createPublicClient({ chain: avalancheFuji, transport: http(rpc) });
const next = await client.readContract({ address: market, abi: marketAbi, functionName: "nextId", blockNumber });
const ids = Array.from({ length: Number(next) - 1 }, (_, i) => BigInt(i + 1));
const all = await client.multicall({
  allowFailure: false,
  blockNumber,
  contracts: ids.map((id) => ({ address: market, abi: marketAbi, functionName: "getReceivable", args: [id] })),
});
const active = new Set(
  (await client.readContract({ address: pool, abi: poolAbi, functionName: "activeInvoices", blockNumber })).map(String),
);
const funded = ids
  .map((id, i) => ({ id, r: all[i] }))
  .filter(({ r }) => r.investor.toLowerCase() === pool.toLowerCase())
  .sort((a, b) => Number(b.id - a.id));
const values = await client.multicall({
  allowFailure: false,
  blockNumber,
  contracts: funded.filter(({ id }) => active.has(String(id))).map(({ id }) => ({ address: pool, abi: poolAbi, functionName: "invoiceValue", args: [id] })),
});
let v = 0;
const page = funded.map(({ id, r }) => ({
  id: Number(id),
  status: STATUS[Number(r.status)],
  cost: r.fundedAmount.toString(),
  value: active.has(String(id)) ? values[v++].toString() : "0",
}));
const mcp = tool.data.exposures.map((e) => ({ id: e.id, status: e.status, cost: e.cost.base_units, value: e.value_in_nav.base_units }));

console.log(`block ${blockNumber}; pool ${pool}`);
console.log("page rule (investor == pool):", JSON.stringify(page));
console.log("pool_summary exposures:      ", JSON.stringify(mcp));
console.log("pool's activeInvoices():     ", JSON.stringify([...active]));
const same = JSON.stringify(page) === JSON.stringify(mcp);
console.log(same ? "pool_summary matches the /pool page's rule: yes" : "pool_summary matches the /pool page's rule: NO");
process.exit(same ? 0 : 1);
