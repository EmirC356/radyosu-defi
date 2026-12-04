# Overnight notes (4 → 5 Dec 2026, web/)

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
