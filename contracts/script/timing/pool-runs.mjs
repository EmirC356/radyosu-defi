// The script that sent the live PeshinPool runs recorded in contracts/DEPLOYMENT.md: one pool demo (deposit,
// register, confirm, fundInvoice, repay) and one default-then-recourse run. It times every transaction from
// eth_sendRawTransaction to the first receipt seen (polled every 100 ms) and records gas and fee.
// It does the same calls as script/PoolDemoFlow.s.sol, but sends each transaction itself so it can time it.
// Keys are read from the environment (PRIVATE_KEY, DEMO_BUYER_KEY, DEMO_FUNDER_KEY, POOL_UNDERWRITER_KEY, as in
// contracts/.env) and never printed. viem is taken from web/node_modules (run `npm install` in web/ first).
// Usage, from the repo root:  node contracts/script/timing/pool-runs.mjs <rpcUrl> <demo|default|both> <out.jsonl>
// Sends real transactions on the RPC given. Team OK only.
import { appendFileSync, readFileSync } from "node:fs";
const V = new URL("../../../web/node_modules/viem/_esm/", import.meta.url).href;
const { createPublicClient, createWalletClient, http, encodePacked, keccak256, decodeEventLog, formatUnits, formatEther, encodeFunctionData } =
  await import(V + "index.js");
const { privateKeyToAccount } = await import(V + "accounts/index.js");
const { avalancheFuji } = await import(V + "chains/index.js");

const [rpc, mode, out] = process.argv.slice(2);
const local = rpc.includes("127.0.0.1");
const C = new URL("../../abi/", import.meta.url);
const marketAbi = JSON.parse(readFileSync(new URL("InvoiceMarket.abi.json", C), "utf8"));
const poolAbi = JSON.parse(readFileSync(new URL("PeshinPool.abi.json", C), "utf8"));
const erc20Abi = [
  { type: "function", name: "approve", stateMutability: "nonpayable", inputs: [{ name: "s", type: "address" }, { name: "a", type: "uint256" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "balanceOf", stateMutability: "view", inputs: [{ name: "a", type: "address" }], outputs: [{ type: "uint256" }] },
];
const MARKET = "0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4";
const POOL = "0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599";
const USDC = "0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a";

const transport = http(rpc, { retryCount: 5, retryDelay: 300 });
const pub = createPublicClient({ chain: avalancheFuji, transport });
const acct = {
  seller: privateKeyToAccount(process.env.PRIVATE_KEY),
  buyer: privateKeyToAccount(process.env.DEMO_BUYER_KEY),
  funder: privateKeyToAccount(process.env.DEMO_FUNDER_KEY),
  underwriter: privateKeyToAccount(process.env.POOL_UNDERWRITER_KEY),
};
const wallet = Object.fromEntries(Object.entries(acct).map(([k, a]) => [k, createWalletClient({ account: a, chain: avalancheFuji, transport })]));
const log = (o) => { const line = JSON.stringify(o, (_, v) => (typeof v === "bigint" ? v.toString() : v)); appendFileSync(out, line + "\n"); console.log(line); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const read = (address, abi, functionName, args = []) => pub.readContract({ address, abi, functionName, args });

async function send(step, who, address, abi, functionName, args) {
  const w = wallet[who];
  const data = encodeFunctionData({ abi, functionName, args });
  const prepared = await w.prepareTransactionRequest({ to: address, data });
  const signed = await w.signTransaction(prepared);
  const sentAt = Date.now();
  const t0 = performance.now();
  const hash = await pub.sendRawTransaction({ serializedTransaction: signed });
  let rcpt = null;
  while (!rcpt) {
    rcpt = await pub.getTransactionReceipt({ hash }).catch(() => null);
    if (!rcpt) await sleep(100);
  }
  const ms = Math.round(performance.now() - t0);
  const fee = rcpt.gasUsed * rcpt.effectiveGasPrice;
  log({ step, from: who, call: functionName, hash, block: rcpt.blockNumber, status: rcpt.status, sentAt, confirmMs: ms,
    gasUsed: rcpt.gasUsed, gasPriceWei: rcpt.effectiveGasPrice, feeWei: fee, feeAvax: formatEther(fee) });
  if (rcpt.status !== "success") throw new Error(`${step} reverted`);
  return rcpt;
}

async function poolState(label) {
  const [nav, idle, share, supply, active] = await Promise.all([
    read(POOL, poolAbi, "totalAssets"), read(POOL, poolAbi, "idleAssets"), read(POOL, poolAbi, "convertToAssets", [10n ** 12n]),
    read(POOL, poolAbi, "totalSupply"), read(POOL, poolAbi, "activeInvoices"),
  ]);
  const block = await pub.getBlock();
  log({ state: label, blockTime: block.timestamp, nav, navUsdc: formatUnits(nav, 6), idle, oneShareUnits: share, oneShareUsdc: formatUnits(share, 6), totalSupply: supply, active });
}

async function balances(label) {
  const b = {};
  for (const [k, a] of Object.entries(acct)) {
    const [usdc, avax] = await Promise.all([read(USDC, erc20Abi, "balanceOf", [a.address]), pub.getBalance({ address: a.address })]);
    b[k] = { address: a.address, usdc: formatUnits(usdc, 6), avax: formatEther(avax) };
  }
  log({ balances: label, ...b });
}

function registeredId(rcpt) {
  for (const l of rcpt.logs) {
    if (l.address.toLowerCase() !== MARKET.toLowerCase()) continue;
    try {
      const ev = decodeEventLog({ abi: marketAbi, data: l.data, topics: l.topics });
      if (ev.eventName === "Registered") return ev.args.id;
    } catch {}
  }
  throw new Error("no Registered event");
}

async function register(step, face, dueIn) {
  const now = (await pub.getBlock()).timestamp;
  const invoiceNo = `POOL-${now}`;
  const hash = keccak256(encodePacked(["address", "string"], [acct.seller.address, invoiceNo]));
  const due = now + BigInt(dueIn);
  const rcpt = await send(step, "seller", MARKET, marketAbi, "register", [hash, acct.buyer.address, face, due, 300]);
  const id = registeredId(rcpt);
  log({ invoice: step, id, invoiceNo, invoiceHash: hash, face, dueDate: due });
  return { id, due };
}

async function demo() {
  await poolState("demo: before");
  await send("demo: funder approve 500", "funder", USDC, erc20Abi, "approve", [POOL, 500_000_000n]);
  await send("demo: funder deposit 500", "funder", POOL, poolAbi, "deposit", [500_000_000n, acct.funder.address]);
  await poolState("demo: after deposit");
  const { id } = await register("demo: seller register 20", 20_000_000n, 86_400);
  await send("demo: buyer confirm", "buyer", MARKET, marketAbi, "confirm", [id]);
  await send("demo: underwriter fundInvoice", "underwriter", POOL, poolAbi, "fundInvoice", [id]);
  await poolState("demo: after funding");
  await send("demo: buyer approve 20", "buyer", USDC, erc20Abi, "approve", [MARKET, 20_000_000n]);
  await send("demo: buyer repay", "buyer", MARKET, marketAbi, "repay", [id]);
  const r = await read(MARKET, marketAbi, "getReceivable", [id]);
  log({ check: "demo receivable", id, status: r.status, investor: r.investor, fundedAmount: r.fundedAmount });
  await poolState("demo: after repay");
}

async function dflt() {
  await poolState("default: before");
  const { id, due } = await register("default: seller register 20 (due in 120 s)", 20_000_000n, 120);
  await send("default: buyer confirm", "buyer", MARKET, marketAbi, "confirm", [id]);
  await send("default: underwriter fundInvoice", "underwriter", POOL, poolAbi, "fundInvoice", [id]);
  await poolState("default: after funding");
  const target = due + 600n + 1n;
  if (local) {
    const now = (await pub.getBlock()).timestamp;
    await pub.request({ method: "evm_increaseTime", params: [Number(target - now) + 1] });
    await pub.request({ method: "evm_mine", params: [] });
  } else {
    while ((await pub.getBlock()).timestamp <= target) await sleep(15_000);
  }
  const r1 = await read(MARKET, marketAbi, "getReceivable", [id]);
  log({ check: "past due + grace, unmarked", id, status: r1.status, invoiceValue: await read(POOL, poolAbi, "invoiceValue", [id]) });
  await poolState("default: past grace, not marked");
  await send("default: markDefaulted", "underwriter", MARKET, marketAbi, "markDefaulted", [id]);
  await poolState("default: after markDefaulted");
  await send("default: seller approve 20", "seller", USDC, erc20Abi, "approve", [MARKET, 20_000_000n]);
  await send("default: seller repay (recourse)", "seller", MARKET, marketAbi, "repay", [id]);
  const r2 = await read(MARKET, marketAbi, "getReceivable", [id]);
  log({ check: "default receivable", id, status: r2.status, investor: r2.investor });
  await poolState("default: after recourse");
}

log({ run: mode, rpc: local ? "local fork" : rpc, startedAt: new Date().toISOString() });
await balances("before");
if (mode === "demo" || mode === "both") await demo();
if (mode === "default" || mode === "both") await dflt();
await balances("after");
log({ done: true, finishedAt: new Date().toISOString() });
