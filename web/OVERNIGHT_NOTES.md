# Overnight notes (night of 3 → 4 Dec 2026, web/)

Running log. The final report is at the bottom.

## Log

- Started. Read PROJE.md (export pivot, banned phrases, 7 mocks, on/off-chain table), naz/2026-12-03_marka_kiti.md,
  naz/logo/, radyosu-defi-pool/contracts/INTERFACE.md (PeshinPool section) and its ABI.
- Claude in Chrome was **not connected** when I started, so MetaMask could not be driven at the start.
- Mid-run instruction from Emir: **no Fuji transactions before 04:30 Istanbul** (another session uses the demo
  wallets until then); items 1–5 first.
- Items 1–5 committed in `2c7dc1d` (one commit: strings, routes, theme and mocks touch the same files).
- 6a/6b committed in `f624e37`. Fork test (anvil fork of Fuji, 2 s blocks, anvil's public accounts as demo keys,
  two app instances: `next dev` :3200 and `next start` :3201): 6 receivables, every step fired at once, split
  across both instances → 18/18 succeeded, one real nonce clash logged and retried. Same receivable hit 3× at
  once from both instances → exactly one transaction per step, the other two get `wrong-status`. This test
  found two bugs, fixed before the commit: a revert during gas estimation came back as a generic 502, and the
  queue leaked an unhandled rejection.
- 6c: no real Core or MetaMask could be driven (Chrome not connected). Tested with a test EIP-6963 provider on the
  fork that starts on chain 0x1 and doesn't know Fuji: MetaMask-style (error 4902) → wagmi adds Fuji and switches;
  Core-style (-32603 "Unrecognized chain ID") → wagmi's switch fails, our follow-up adds Fuji
  (wallet_addEthereumChain) and switches, with no click on the banner. Both end connected on 43113.
- 6d: an account with 0 AVAX gets the panel (needs, address + copy, faucet link, how to come back); after funding
  it on the fork the panel disappeared by itself within 8 s.
- Item 7 committed in `f0f89b3`. Fork test: deployed PeshinPool on the anvil fork from the pool repo's existing
  `out/PeshinPool.sol/PeshinPool.json` with `cast send --create` (nothing built or written in the pool repo),
  owner = impersonated market owner, underwriter = anvil account 5, depositor = anvil account 3; market
  `setFunderAllowed(pool)`. In the UI (test wallet): empty pool reads; deposit 500 (approve + deposit, 500
  shares); underwriter funds invoice #7 (fork) from the pool → exposure row with cost 19.50; buyer repays →
  share price 1.000899, NAV 500.45; another account → "Not an approved depositor"; withdraw 100 → 400.089919
  shares. The funding-tx link in the exposure row needs Routescan, so it was not exercised on the fork.
- Item 8 ("Watch a live run"): new server step `POST /api/demo/register` (rate-limited like the others) has the
  `DEMO_SELLER_KEY` wallet register a 5 USDC, 90-day, 2.5% receivable to the demo buyer; the browser then calls
  confirm, fund and repay with the existing demo steps and shows each tx link, then links to the invoice. The
  server refuses if the seller key is the market owner or if seller equals buyer/funder; without the key the card
  shows "disabled" with the reason. Fork test: one click → invoice #8 went Registered → Confirmed → Funded → Repaid,
  all four rows in the history; due date set to end of day (Istanbul) so the term reads "90-day" (first try showed 89).
- Live-test tooling (all outside the repo, in my scratchpad): a local JSON-RPC signer (`127.0.0.1:8546`) that
  forwards reads to Fuji and signs `eth_sendTransaction` for known test keys (the two demo keys read from
  `.env.local`, plus three fresh keys generated tonight; no key printed), a test EIP-6963 wallet injected into
  headless Chrome (Playwright) that sends through it, and a driver script. Rehearsed end to end on the anvil fork
  with fork-only keys before touching Fuji: concurrent one-wallet runs #12/#13 (both tabs click each step at the
  same moment) and the three-wallet run #14, all Repaid. The rehearsal caught a bug in my driver (it treated a
  pending history row as done), not in the app.

- 04:30:45 Istanbul: past the cut-off. The demo wallets' nonces had not moved since 03:45 (buyer 15, funder 11),
  so the other session was done. Sent 0.01 test AVAX from the demo funder to each of the three fresh test wallets
  (Fuji gas price was 160 wei, so that is plenty).
- **Live run 1 + 2 (one-wallet path, two browser windows at the same time):** sellerA `0x4417…627c` and sellerB
  `0x0430…A802` each registered an invoice to the demo buyer (20 USDC, 90 days, 2.5%, the form defaults), then both
  windows clicked "Simulate buyer confirmation", "Simulate funding" and "Simulate buyer payment" at the same moment
  (a barrier in the driver). Invoices **#7 and #8** both went Registered → Confirmed → Funded → Repaid in 33 s, with no
  error on either page. No nonce clash happened this time: the per-wallet queue simply ordered the requests.
- **Live run 3 (three-wallet path):** sellerA registered **#9** to buyerC `0xEc13…86E2` (a fresh wallet), buyerC
  clicked "Confirm invoice", the demo funder's key, used as an ordinary browser wallet, clicked "Fund for 19.50 USDC",
  sellerA sent buyerC 20 USDC, and buyerC clicked "Pay 20.00 USDC". Repaid in 31 s. The detail page shows every
  history row with its Snowtrace link and "Paid by: 0xEc13…86E2 (Buyer)" (`screenshots/detail.png`).
- Found while screenshotting: React hydration error #418 on `/funder` whenever a wallet is present (deterministic).
  Cause: `InvestorScreen` rendered "Receivables I funded" based on the wallet address during hydration; the server
  never has an address. Fixed in `ffea480` (render it after mount; same guard on the pool's position card, which had
  the same pattern). Re-checked all five pages with and without a wallet on a fresh production build: no errors.
- Swept the fresh wallets' leftover test USDC back to the demo buyer (19 + 19.5). Net effect of the three runs:
  demo buyer 760 → 758.5 USDC, demo funder 507.2 → 508.55 USDC and 0.20 → 0.17 AVAX. The fresh wallets keep about
  0.01 AVAX each and no USDC; their keys are only in my scratchpad (`live/keys.json`), never in the repo.

## Final report

### Done (commits on the current branch, authored as Emir, no Claude lines, nothing pushed)

| Commit | What |
|---|---|
| `2c7dc1d` | Items 1–5: Peshin name; English-only UI from one strings file (`src/i18n/en.ts`, Turkish file deleted); routes `/seller`, `/buyer`, `/funder`, `/invoice` with 307 redirects from `/isletme`, `/alici`, `/fonlayan`, `/fatura`; home page around the PROJE.md one-liner and the on/off-chain table; brand palette and Geist through `src/theme/theme.css` with a contrast check script; `Logo` component (wordmark + `naz/logo/icon.svg`); the seven mocks labelled where they apply; term in days + implied annual rate next to every discount; form defaults 20 USDC / 90 days / 2.5%. Also the add-and-switch to 43113 and the no-AVAX panel (6c, 6d). |
| `f624e37` | 6a/6b: demo sends serialized per wallet, pending nonce, retry on nonce errors, revert during estimation → clear 409 instead of 502; fallback Fuji RPC on the server (and in the browser transport). |
| `f0f89b3` | Item 7: `/pool` behind `NEXT_PUBLIC_POOL_ADDRESS` (page and nav link absent when unset). |
| `5984623` | Item 8: "Watch a live run", disabled without `DEMO_SELLER_KEY`. |
| `ffea480` | Hydration fix on `/funder` and the pool position card. |
| `781e657` | These notes and `screenshots/`. |
| `ec526d2` | Live run keeps the invoice link after a failed step; `NEXT_PUBLIC_POOL_ADDRESS` in `.env.example`; notes. |

### Verified, and how

- `npx tsc --noEmit`, `npx eslint .` and `npm run build` all pass on the final code with the real `.env.local`.
- Production build: `/pool` → 404 and no Pool link in the nav (no `NEXT_PUBLIC_POOL_ADDRESS`); the four old routes
  → 307 to the new ones; no fork address in the client bundle; the publicnode fallback is in it.
- No Turkish characters or Turkish route words left in `src/` (only the redirect sources in `next.config.ts`);
  none of PROJE.md's banned phrases in `src/` (literal grep, plus reading the copy).
- Server fallback RPC (6b): production server started with `FUJI_RPC_URL` pointed at a dead port; `GET /api/demo`
  still returned the live Fuji balances (through publicnode). All four old routes checked: `/alici` → `/buyer`,
  `/fatura?id=9` → `/invoice?id=9`, `/isletme` → `/seller`, `/fonlayan` → `/funder` (307).
- Contrast: `node scripts/contrast.mjs`, all 16 pairs from the brand kit pass AA (lowest 5.51).
- On live Fuji with the real contract, in headless Chrome: the full one-wallet path twice, **at the same time in two
  windows** (#7, #8), and the three-wallet path once (#9). That is the 3-run budget, not exceeded.
- On live Fuji (read-only): the no-AVAX panel for a wallet with 0 AVAX (`screenshots/no-gas-panel.png`).
- On an anvil fork of Fuji (fork-only keys): the concurrency stress (18/18 steps across two server instances, one real
  nonce clash retried; same invoice hit 3× → exactly one tx per step), MetaMask-style and Core-style add-and-switch,
  the whole pool page, and "Watch a live run".
- Screenshots in `web/screenshots/`: `home.png`, `seller.png`, `funder.png`, `detail.png` (#9, three-wallet),
  `detail-one-wallet-7.png`, `no-gas-panel.png`.

### Not verified

- **Real MetaMask and real Core.** Chrome wasn't connected at the start, and MetaMask popups can't be approved
  unattended. Every wallet test used a test EIP-6963 provider that behaves like MetaMask (error 4902) or Core
  (-32603) and sends through a local signer. Please try both real wallets once on a clean profile (connect, then
  check it adds and switches to Fuji).
- **"Watch a live run" on Fuji**: there is no `DEMO_SELLER_KEY` in `.env.local`, and it would have been a 4th run.
  Fork only.
- **The pool on Fuji**: it isn't deployed. Fork only. The funding-tx link in the pool's exposure table needs Routescan,
  so it couldn't show on the fork. The hydration guard added to the pool card was type-checked, not run.
- **Cross-instance guarantees on Vercel** (see the comment block in `src/lib/server/demo.ts`). The queue only
  orders sends inside one server instance. Across instances we rely on reading the pending nonce plus up to 3 retries
  on nonce errors. That worked on the fork with two instances, but it is not a lock: under heavy load on many instances
  a step can still fail and come back as "busy, try again" or a nonce error the visitor has to retry.
- The browser-side fallback transport (it is in the bundle, but I never made the primary fail in a browser), and a
  server *send* falling over to the second RPC (only reads were tested with a dead primary).
- The three-wallet run used three separate browser windows, one wallet each. Switching accounts inside one wallet
  (what the on-screen hint tells judges to do) was not re-tested tonight.
- The live-run refusal when `DEMO_SELLER_KEY` is the market owner is code-only (not exercised).
- Mobile layout: only looked at it in the desktop viewport tonight.

### Choices I made on your behalf

1. Surface-2 `#111111` and border `#292929` are not in the brand kit; I took them from Naz's earlier `stil-karari.md`.
   All other colours and the font (Geist) are the kit's.
2. Geist Mono for addresses and hashes; tabular numbers for amounts.
3. The mock label reads "Simulated" (orange, `--sim`), used on every simulated step and mock card.
4. Locale `en-US` for numbers and dates; dates in the visitor's time zone, due dates at 23:59 Istanbul.
5. The detail route is `/invoice` (from `/fatura`); `/pool` for the pool.
6. My English for the PROJE.md table (it says "aynen", word for word, so please check the wording):
   "Faturayı ve gümrük/sevk belgelerini kontrol etmek | Zincir dışı, lisanslı faktoring şirketi" →
   "Checking the invoice and the customs/shipping documents | Off-chain, licensed factoring company";
   "İhracatçıya ödeme | Zincir dışı, faktoring şirketinden banka havalesi" → "Paying the exporter | Off-chain, bank
   transfer from the factoring company"; "Alıcıdan tahsilat | Zincir dışı" → "Collecting from the buyer | Off-chain";
   "Sermaye, fonlama kuralları, geri ödeme sırası, zararın paylaşımı | Zincirde" → "Capital, funding rules,
   repayment order, loss sharing | On-chain". The pitch: "Peshin is on-chain dollar funding infrastructure for
   Turkish exporters' open-account export receivables: the exporter gets paid today, the funder earns the discount,
   and a smart contract enforces the rules."
7. The home page's second line ("…yet borrows against it at Turkish SME rates. Peshin lets more funders price that
   buyer's risk directly.") translates PROJE.md's problem row plus the approved framing. It is not a "cheaper money"
   claim, but it is close enough that you may want to re-read it.
8. Term = whole days, rounded down, from funding (or today, before funding) to the due date. Implied annual rate =
   discount ÷ funding amount × 365 ÷ days (simple, not compounded). On a past-due or 1-day invoice it is honest but
   large (old invoice #1 shows 1,128.87% a year).
9. The demo wallets approve 50× the cap (1,000 USDC) at once, so most steps are a single transaction.
10. Fallback RPC: `https://avalanche-fuji-c-chain-rpc.publicnode.com` (checked: chain 0xa869, `eth_call`, CORS `*`).
    `none` turns it off.
11. "Watch a live run" registers 5 USDC (not 20), 90 days, 2.5%. Each run moves 5 USDC from the demo buyer to the
    seller wallet for good (the seller is paid 4.88, the funder gets back 5 minus the fee), so the demo buyer slowly
    drains. Top it up now and then.
12. For live testing I used a local signer + test wallet, not your MetaMask; three fresh test wallets funded with
    0.01 AVAX each from the demo funder; the demo funder's key as the funder in the three-wallet path (so its
    "Funded" row carries the Simulated tag, which is accurate: it is a team test wallet).
13. Unverified 🟡 figures from PROJE.md (fee as % of face, dollar discount rates) are left off the site.
14. Items 1–5 went in as one commit because the strings, routes, theme and mocks touch the same files.
15. Home headline "Export today. Get paid today." and the eyebrow "For Turkish exporters selling on open account"
    are my wording, not PROJE.md's.
16. A demo wallet queues at most 6 waiting requests per server instance; beyond that the visitor gets "busy, try
    again in a few seconds". The no-AVAX panel shows under 0.005 test AVAX.
17. If a live run fails part-way, the card keeps the invoice link so the run can be finished from the invoice page.
18. Screenshots are committed (about 1.3 MB) so the README can link them; delete the folder if you'd rather not.

### Needs you in the morning (env variables first)

1. **`DEMO_SELLER_KEY`** (new, server-only, optional): a fresh Fuji wallet with a little test AVAX, never the owner or
   deployer key, different from the buyer and funder keys. Set it in `web/.env.local` and on Vercel to enable "Watch a
   live run". Then try it once.
2. **`NEXT_PUBLIC_POOL_ADDRESS`** (new): set it once PeshinPool is on Fuji; `/pool` and its nav link appear. The
   ABI comes from `node scripts/sync-abi.mjs --pool <path to PeshinPool.abi.json>` if it changes.
3. **`NEXT_PUBLIC_FUJI_RPC_FALLBACK_URL` / `FUJI_RPC_FALLBACK_URL`** (new, optional): default publicnode; `none`
   turns the fallback off. Already in `web/.env.example`.
4. Root README / `hackathon.json` (I didn't touch them): the env table has no `DEMO_SELLER_KEY` or
   `NEXT_PUBLIC_POOL_ADDRESS`; the "mocked" list should match the seven mocks; the screenshot links can point at
   `web/screenshots/`.
5. Banned phrase outside `web/`: `contracts/RISKS.md` and the pool repo's `contracts/RISKS.md` say "We position
   ourselves as settlement infrastructure" and "USDC on Fuji is a disclosed test stand-in". PROJE.md bans the first,
   and the second is close to "USDC stands in for TL". I didn't edit either (contracts/ is off limits for me).
6. Logo: when Naz's new files land, swap them in one place: `src/components/Logo.tsx`, `public/brand/icon.svg`,
   `src/app/icon.svg`.
7. Try real Core and MetaMask once (see "Not verified").
8. Invoice #3 on Fuji (from the earlier session: its buyer `0x0b49…` isn't in your wallet) still sits in Registered.
   The contract has no cancel; it stops showing as actionable after its due date. Nothing to do unless it bothers you.
9. Nothing is pushed or deployed. The branch has my eight commits (the last one only touches these notes) plus the README commits from the other session.

## Morning follow-up (4 Dec)

- PeshinPool is live (`0x68D9…6599`), merged into main. `contracts/INTERFACE.md` and both ABIs on main match what
  `web/` was built against (re-synced: no change). `NEXT_PUBLIC_POOL_ADDRESS` is now in `web/.env.local`.
- `/pool` read-only on live Fuji: NAV 501.08 USDC, share price 1.002159, 500 shares, idle 501.08; #5 and #6
  Repaid. Fix (`dcc2664`): the table now lists every receivable the pool funded, read from the market, because the
  pool had already pruned #5 from `activeInvoices()`. Demo funder → "approved depositor", 500 shares worth 501.08;
  another wallet → "Not an approved depositor". No deposit or withdraw sent. Screenshots `screenshots/pool-*.png`.
- "Watch a live run" on live Fuji with the new `DEMO_SELLER_KEY` (`0x7060…328B`): one click, no wallet → invoice
  #10 registered, confirmed, funded, repaid in 18 s; checked on-chain (status Repaid, all four txs successful from
  seller, buyer, funder, buyer). Screenshot `screenshots/live-run.png`.
- The pool's underwriter was rotated (contracts side). The web app never reads or shows the underwriter, so no
  change needed.
