# Peshin MCP endpoint (branch `mcp`, experimental, not merged)

## Report (5 Dec 2026, 07:35 Istanbul)

**Update, 5 Dec 2026, after Emir's test with a real client (Claude Code):** three fixes, all verified on port 3200
against live Fuji (block 62134590):
- `pool_summary.exposures` now lists every receivable the pool funded, read from the market (investor == pool), the
  same rule as the `/pool` page: #6 and #5. It used to read the pool's pruned `activeInvoices()`, which holds only #6.
  Each exposure says whether the pool still tracks it (`in_pool_active_list`); a pruned one has value 0 in NAV.
  `npm run check:mcp-pool -- http://localhost:3200` applies the page's rule to the chain on its own, at the block
  `pool_summary` reports, and compares ids, statuses, costs and values (exit code 1 on a difference). It passes,
  and the rendered `/pool` page shows the same two rows, NAV, idle cash and share price.
- `get_receivable`'s history is in chain order (block number, then log index). Receivable 6 now reads registered,
  confirmed, funded, **defaulted, repaid**. Each step has `block_number`, `log_index` and `sender_role` (seller,
  buyer, pool, underwriter, funder (wallet); for a default by an unrelated address, "third party; anyone may mark a
  default after the grace period"). A pool-funded step also has `tx_from`, the underwriter who sent it. The
  underwriter is read at the step's own block, because it changed: #6's default was marked by `0x1b22…d5aE`, the
  underwriter then (today's is `0x774b…679A`, which is what `pool_summary.underwriter` shows), so it says
  "underwriter", not "third party". The pool and its underwriter count as parties only on a receivable the pool
  funded; on a wallet-funded one they are third parties. #6 was repaid by the seller under recourse. A scan of
  `get_receivable` over ids 1–30: every history is in chain order, no step lacks a block number or log index, every
  sender has a role; #6 holds the only default on chain today, so "third party" is covered by unit tests only.
- Caveat 3 is now "Listings #22 to #27 are team samples."

Tests: `npm run test:mcp`, 20 passing (the 8 below, plus 12 for the history: a defaulted-then-repaid receivable,
same-block order by log index, unknown blocks, recourse, every role, an underwriter that changed, a wallet-funded
receivable, no role invented). Rerun as well: the SDK client script (4 tools; ids match `/api/marketplace`; now 30
receivables; provenance and caveats on every result), 404 with `MCP_ENABLED=0`, the grep (no sending code, keys or
env values), typecheck, lint, build. Not rerun (unchanged code): the 404 with no `NEXT_PUBLIC_LISTINGS_ADDRESS`
(needs its own build), the Inspector, the rate limit. The "Not verified: a real AI client" line below is out of
date: Emir connected Claude Code.
Changed: `src/lib/mcp/history.ts` (new, pure), `data.ts`, `tools.ts`, `scripts/mcp-history.test.mjs`,
`scripts/mcp-pool-check.mjs`, `package.json` (scripts), and `src/lib/events.ts` (additive: each step keeps its block
number and log index; nothing else in the app reads them).

**First report: finished and verified locally against live Fuji, with the gaps listed below.** Branch `mcp`, worktree
`../radyosu-defi-mcp`, its commits sit on top of `main` at `a3ac535` (`git log main..mcp`). Not merged, not pushed, not deployed.

**What works:** `/api/mcp` (Streamable HTTP, stateless) with four read-only tools: `list_receivables`,
`get_receivable`, `pool_summary`, `portfolio_stats`. Every result is `{ data, provenance, caveats }`. The
receivable data comes from the same reader as `/api/marketplace` (`readMarketplace` in `lib/listings.ts`), pinned to
one block per snapshot, so a result's numbers all come from the block named in its provenance. The 15 s snapshot
cache is the same as the marketplace's.

**Verified, and how** (an SDK client script, `@modelcontextprotocol/client` 2.4.0, against `next start` on port 3500):
- the client connects and lists exactly **4 tools**, then calls each one against live Fuji;
- `list_receivables` with no filters returns the same ids as `/api/marketplace`: [22, 23, 24, 25, 26, 27];
- `listed_only: false` returns all 28 receivables (2 Registered, 6 Confirmed, 2 Funded, 18 Repaid);
  `funded_by: "pool"` returns #5 and #6;
- `get_receivable` 22 gives history registered + confirmed with both tx hashes (also in `provenance.tx_hashes`);
  19 gives registered, confirmed, funded, repaid "paid by buyer"; id 99999 gives an `isError` result;
- `pool_summary` matches `/pool`: NAV 501.08, idle cash 501.08, share price 1.002159, 500 shares (`/pool` reads the
  latest block on its own; no pool transaction happened in between);
- `portfolio_stats` matches the hand calculation in §5; an unknown country gives `empty: true` and zeros, no NaN;
  `sector: 42` is refused by the input schema;
- every result has `provenance` and the four `caveats`;
- **404 both ways:** with the marketplace switch on but `MCP_ENABLED` unset, GET/POST/DELETE/OPTIONS/PUT all 404;
  with `MCP_ENABLED=1` but no `NEXT_PUBLIC_LISTINGS_ADDRESS`, all 404;
- **no secrets:** the worktree's `.env.local` holds only the three public `NEXT_PUBLIC_*` addresses, no keys; the
  server started and answered. `grep` on `src/lib/mcp/*` and `src/app/api/mcp/route.ts`: no `writeContract`,
  `sendTransaction`, wallet client, private key, `_KEY` or mnemonic; the only environment reads are `MCP_ENABLED`
  and `VERCEL` (the rate-limit IP rule); nothing imports `lib/server/demo.ts` (where the demo keys are read). The RPC
  is the browser's public list (`RPC_URLS`), not `FUJI_RPC_URL`;
- unit tests: `npm run test:mcp`, 8 passing (weighted average, empty set, single row, top five with cumulative
  share, ties by address, case-insensitive buyers, by country/status/sector);
- typecheck, lint and the production build pass on `mcp`.

Also verified:
- **the official MCP Inspector** (CLI mode, the command in step 3 below): `tools/list` gives the four tools and
  `tools/call portfolio_stats` returns 68.06 days;
- a raw 2025-era `initialize` (`protocolVersion` 2025-06-18) is answered through the handler's fallback;
- reads pinned to a cached block keep working at cache age: five `pool_summary` calls on the same block over 16 s,
  no errors;
- **the rate limit**: once 60 requests in a minute are spent, the endpoint answers 429. A plain GET answers 405
  (stateless handler, as its docs say).

**Not verified:** a real AI client (Claude, Cursor) connected to it; anything on Vercel (the rate limit and cache are
per instance there).

**Where the docs differed from the plan, and what I did:** nothing contradicted the plan. The current docs use
`mcp-handler` **v2** with the new `@modelcontextprotocol/server` package (not `@modelcontextprotocol/sdk`), so that is
what is installed. Other choices are in §7.

**Five-minute script for Emir:**
1. `cd ../radyosu-defi-mcp/web`, then `npm install` (already done in the worktree).
2. Build and start (PowerShell):
   `$env:NEXT_PUBLIC_LISTINGS_ADDRESS="0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE"; npm run build`, then
   `$env:MCP_ENABLED="1"; npx next start -p 3500`.
3. In another terminal: `npx @modelcontextprotocol/inspector@latest --server-url http://localhost:3500/api/mcp --transport http`,
   connect, open Tools, run `portfolio_stats` with no input, then `list_receivables` with `max_remaining_days: 90`.
4. Run `get_receivable` with `id: 19` and look at `history` (tx hashes, "paid by buyer").
5. Stop the server and start it without `MCP_ENABLED`: `/api/mcp` is a 404.


## 1. What it is, and what it is not

A read-only [Model Context Protocol](https://modelcontextprotocol.io) endpoint, `/api/mcp`, that lets a funder's
analyst ask questions about Peshin's public on-chain data from their own AI tool instead of asking for a
spreadsheet. It is a second access channel onto the same data as `/api/marketplace` and `/pool`: four tools read the
Fuji contracts (InvoiceMarket, PeshinPool, ListingRegistry) at request time, through the same reader as the
marketplace. Every answer carries a `provenance` block (chain, block, contracts, receivable ids, transaction hashes)
and a `caveats` list.

What it is **not**:
- Not an agent and not automation: nothing acts, nothing sends a transaction, there is no wallet and no key.
- Not a private data room and not scoped per institution: it serves public testnet data to anyone who can reach it.
  In production, identity and scope would be checked server-side, per institution.
- No claim that any fund or asset manager uses it or has agreed to.
- Test USDC only (no EUR, no other currency); no insurance or verification status exists in the data.

## 2. Run it and connect a client

The endpoint exists only when **both** are set; otherwise every method answers 404:

| Variable | Value | Kind |
|---|---|---|
| `NEXT_PUBLIC_LISTINGS_ADDRESS` | `0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE` (the marketplace switch) | build time |
| `MCP_ENABLED` | `1` | server, read per request |

No secret is needed: with no keys configured the server starts and answers (tested). Locally, from `web/`:

```powershell
npm install
$env:NEXT_PUBLIC_LISTINGS_ADDRESS="0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE"; npm run build
$env:MCP_ENABLED="1"; npx next start -p 3500
```

(`NEXT_PUBLIC_MARKET_ADDRESS`, `NEXT_PUBLIC_POOL_ADDRESS` and `NEXT_PUBLIC_MARKET_DEPLOY_BLOCK` come from
`.env.local` as for the rest of the app; they are public addresses, not secrets.)

Clients connect over **Streamable HTTP** to the route's full URL (per the docs below). For example:

- MCP Inspector (official):
  `npx @modelcontextprotocol/inspector@latest --server-url http://localhost:3500/api/mcp --transport http`
  or, from a script: `npx @modelcontextprotocol/inspector@latest --cli http://localhost:3500/api/mcp --transport http --method tools/list`
- Cursor, `.cursor/mcp.json`: `{ "mcpServers": { "peshin": { "url": "https://<deployment>/api/mcp" } } }`
- Claude: Connectors → Add custom connector → the deployment's URL (`https://<deployment>/api/mcp`). Claude connects
  from its own infrastructure, so it needs a deployed URL, not localhost.
- A stdio-only client: `npx -y mcp-remote http://localhost:3500/api/mcp`.

## 3. Tools

| Tool | Input | Returns |
|---|---|---|
| `list_receivables` | `listed_only` (default true), `buyer_country`, `sector`, `status`, `min_face`, `max_face`, `max_remaining_days`, `funded_by`, `limit` (default 50, max 200) | rows, newest first |
| `get_receivable` | `id` | the row plus `history` in chain order (each step's block, log index, tx hash, block time, sender and its role; who repaid) |
| `pool_summary` | none | NAV, idle cash, shares, share price, caps, list limit, every receivable the pool funded |
| `portfolio_stats` | the same filters | count, total face, face-weighted averages, by country / sector / status, top five buyers |

Every result is one JSON text block `{ data, provenance, caveats }`.

## 4. Example questions and the calls that answer them

The data that exists today: six open listings (#22–#27), all team samples, all with the **same buyer**
(`0xa2A3…b2fE`), one each in AE, NL, US, GB, IT and DE. So concentration answers are trivially 100 % today.

1. *"Show listed receivables whose buyers are in Germany with at most 90 days left. What is the total face, the
   weighted average remaining term, and the share of the five largest buyers?"*
   `portfolio_stats { buyer_country: "DE", max_remaining_days: 90 }` (and `list_receivables` with the same filters
   for the rows). Today: one receivable, #22, 20 USDC, 29 days, top buyer 100 %.
   Adapted to the data, without the country: `portfolio_stats { max_remaining_days: 90 }` gives #22–#26: total
   85 USDC, weighted average (20×89 + 12×74 + 18×59 + 15×44 + 20×29) / 85 = 4970 / 85 = **58.47 days**, one buyer
   with share 1.
2. *"What has the pool funded, and what is it worth now?"* `pool_summary`: NAV 501.08 USDC, all idle; two
   exposures (#6 and #5, both repaid, cost 19.4 each, value 0 in NAV); caps 20 % per invoice, 30 % per buyer, 120 days, list limit 20.
3. *"Who repaid receivable 19, and when was it funded?"* `get_receivable { id: 19 }`: history with each step's
   transaction hash, block time and sender; the repaid step says "paid by buyer".



## 5. Hand calculation: `portfolio_stats` with no input (the six open listings), block 62125558

| id | face (USDC) | remaining days | discount bps | face × days | face × bps |
|---|---|---|---|---|---|
| 27 | 16 | 119 | 375 | 1904 | 6000 |
| 26 | 20 | 89 | 266 | 1780 | 5320 |
| 25 | 12 | 74 | 205 | 888 | 2460 |
| 24 | 18 | 59 | 164 | 1062 | 2952 |
| 23 | 15 | 44 | 111 | 660 | 1665 |
| 22 | 20 | 29 | 66 | 580 | 1320 |
| **sum** | **101** | | | **6874** | **19717** |

- weighted average remaining days = 6874 / 101 = 68.059… → **68.06** (tool: 68.06);
- weighted average discount = 19717 / 101 = 195.217… → **195.22 bps** (tool: 195.22);
- top buyers: one buyer, 101 of 101 → share **1**, cumulative **1** (tool: the same);
- by country: six buckets of one row each, shares 20/101 = 0.19802 (NL, DE), 18/101 = 0.178218 (GB),
  16/101 = 0.158416 (AE), 15/101 = 0.148515 (IT), 12/101 = 0.118812 (US).

The single-country case, `buyer_country: "DE"`: #22 only, 20 USDC, 29 days, 66 bps, share 1 (tool: the same).


## 6. Docs read first (versions used)

- Vercel, "Deploy MCP servers to Vercel": https://vercel.com/docs/mcp/deploy-mcp-servers-to-vercel (read 5 Dec 2026):
  `mcp-handler` v2 + `@modelcontextprotocol/server` v2 + `zod` v4, a Next.js App Router route, Streamable HTTP.
- `mcp-handler` README (v2.5.0, in the package): stateless; serves the 2026-07-28 spec and falls back to 2025-era
  Streamable HTTP; `createMcpHandler(initialize, options)`; `inputSchema` takes a full `z.object(...)`;
  `registerTool` only; no `basePath` (the route decides the path).
- Installed: `mcp-handler@2.5.0`, `@modelcontextprotocol/server@2.4.0`, `zod@4.6.7`; for the acceptance script only,
  `@modelcontextprotocol/client@2.4.0` (in a scratch folder, not in the app).
- Inspector: https://modelcontextprotocol.io/docs/tools/inspector

## 7. Choices made where the plan left room (all easy to change)

1. **`listed_only` (default true) means "open listing"**: listed, Registered or Confirmed, not past due — the exact
   set `/api/marketplace` shows, so the no-filter comparison holds. The registry flag itself is the row's `listed`;
   a funded receivable can still be `listed: true` (the registry doesn't unlist on funding). An extra field,
   `open_listing`, says which rule a row meets.
2. **Extra row fields:** `open_listing`, `listed_by`. All the plan's fields are there with its names.
3. **`explorer_url`** points to the market contract on Snowtrace (where `getReceivable(id)` can be read): there is
   no per-receivable explorer page. `get_receivable`'s history gives one link per transaction.
4. **`is_team_sample`**: listed by the market owner (the team key), or, when not listed, registered by it. On the
   marketplace the tag only uses the first rule.
5. **History** comes from the explorer's log index (Routescan, the same source as the invoice page's timeline),
   because the public RPC limits log queries to 100 blocks. The values are on-chain events; the provenance block is
   the snapshot's, the history is read at call time.
6. **`portfolio_stats` ignores `limit`**: it covers the whole matching set.
7. **`pool_summary.exposures`** are every receivable the pool funded, read from the market (investor == pool), as on
   the `/pool` page; the pool's own `activeInvoices()` drops repaid and defaulted ones when pruned, so it isn't used
   for the list, only for `in_pool_active_list` and the value in NAV (0 for a pruned one). Changed 5 Dec.
8. **Rate limit** 60 a minute per IP (an MCP session sends several messages), same in-memory pattern as the other
   public routes.
9. **A default to know:** open listings are never Funded, Repaid or Defaulted, so `status: "Repaid"` or
   `funded_by: "pool"` returns nothing unless `listed_only: false` is passed too. The tool's own description says
   so, so an AI client sees it.
10. **Caveat 3** ("Listings #22 to #27 are team samples.", changed 5 Dec) is sent with every result, as specified,
   even for a receivable that isn't a sample; the row's `is_team_sample` is the precise answer.

## 8. To merge it (Emir's call)

1. Review the commits on `mcp` (`git log main..mcp`), then merge into `main` (or cherry-pick).
2. Set `MCP_ENABLED=1` on Vercel (server variable) **and** keep the marketplace switch on; redeploy.
3. Point a client at `https://<deployment>/api/mcp` (§2).

What the README session would have to add (not done here; it isn't web/ code):
- a line in README §6/§8 and the env table for `MCP_ENABLED`;
- `MCP_ENABLED` in the root `.env.example`;
- README §9's "AI/ML" row: "none in the product; a read-only MCP endpoint lets a funder's own tool query the public
  data".
