# UI polish notes (branch `ui-polish`, 5 Dec 2026)

Worktree `../radyosu-defi-ui`, branch `ui-polish`, on top of `main` at `ab79bfd` (`git log main..ui-polish`). Not
pushed, not merged, not deployed. Tier 1 and Tier 2 are done; of Tier 3, items 15, 16 and 17 are done and item 14 is not
started. Tier 3 finished at about 14:10 Istanbul (this machine's clock read 13:57, and it runs at least 10 minutes
behind the time written in the prompt).

**Read this first: the public Fuji RPC is rate-limiting this machine's IP.** At the end of the work
`https://api.avax-test.network/ext/bc/C/rpc` answered HTTP 429 (Cloudflare error 1015) to a plain `eth_blockNumber`.
My page loads in the preview browser very likely contributed. Effects: the web app keeps working (it falls back to
`avalanche-fuji-c-chain-rpc.publicnode.com`, which answered 200), but `node scripts/check-submission.mjs` run from
this network reports about 40 extra "RPC error" lines until the limit lifts. Earlier in the session it reported only
the two demo-video problems, the same as `main`. Rerun it before 16:00 and expect it to be back to those two.

Presentation only: `git diff main -- web/src/hooks web/src/lib web/src/app/api contracts hackathon.json README.md
web/package.json web/package-lock.json` is empty. No new dependency.

## Commits, by item

| Item | Commit | What |
|---|---|---|
| 1 Simulated markers | `0162838`, `2a6330d` | One amber ✱ (`SimMark`) next to each simulated thing; one line per page (`SimLine`); one panel (`MocksPanel`, a native `<dialog>` in the layout) that lists every mock, this page's first; home list as numbered titles in two columns, text on expand. `2a6330d` fixes a hydration error the first version caused on the home page |
| 2 Corner radius | `52b18ef` | Tokens 24/16/14 → 14/10/10; hard-coded 20, 18 → `rounded-card`; 16, 14, 12 → `rounded-control`; tab inner 11 → 7. Status pills unchanged |
| 3 Buttons | `7066730` | `.btn-press` (1px lift, coral shadow on primary, scale 0.98 on press, 120 ms) on `Button`, `ButtonLink`, the hero's second button; `.row-press` on rows; disabled primary is 45% opacity and desaturated |
| 4 Home bar | `5f68fc9` | Bar and `steps-track` / `steps-dot` animation removed |
| 5 Funder order | `345abac` | "Invoices I funded" first (newest 5, "Show all (N)"), then "Open to fund now" (3 newest), then "See all N in the marketplace →" |
| 6 Marketplace | `4500cfd`, `0432019` | Filters in a closed box with "N active"; 5 rows then "Show all (N)"; short cells on one line |
| 7 Pool | `4462435` | Numbers, three cap chips, history, deposit / withdraw; all explanations in one closed "How the pool works" box |
| 8 Header | `3fb83de` | Without a browser wallet: a quiet "Connect wallet" button; the message opens on click |
| 12 MCP note | `72d868e` | Three lines after "Data access", only when `MCP_ENABLED=1` |
| 9, 11, 13 | `03ac864` | Flow diagram, scroll reveal, smooth scroll, shorter home text, background grid and glow (one commit: they share `globals.css`, `page.tsx` and `en.ts`) |
| 10 Page width | `9666d8e` | 1120px two-column layout from 1024px up |
| Review fixes | `dff764f` | A ✱ opens the panel with its page's mocks first; "✱ Team sample" legend above the marketplace table; the reveal arms on the first scroll; `data-scroll-behavior="smooth"` on `<html>` (Next 16: keeps route changes instant) |

Commits are not strictly one per item: `en.ts` and `globals.css` are shared, and hunks could not be staged
separately. The strings for items 7, 9 and 11 landed in the commits for 5 and 12.

### Tier 3 (after Emir's "Start Tier 3")

| Item | Commit | What changed |
|---|---|---|
| 16 Share price chart | `a030f2e` | /pool, "Share price history": a small line chart above the four cards, drawn from the same four values the cards show (live at each block, or the recorded values if the RPC cannot serve past state). Each point links to its transaction; cards and points are numbered 1 to 4. The x axis is the order of the moments, not time |
| 17 Skeletons, success | `2f59026` | Pulsing bars instead of "…" for single values (pool numbers, caps, share history, fee and net profit) and row placeholders instead of "Loading…" for the invoice lists and the marketplace. A confirmed transaction (inline and toast) shows a filled green check that pops in once |
| 15 Hero ship | `496d52e` | The box ship is a container ship: bridge with lit windows, funnel, mast, nine bays of stacked containers, raked bow, wake, slight bob. Naz's v2 item 19: on desktop the skyline and the ship fade out behind the text column, so nothing sits under the pitch. Below 1024px, where the text runs the full width, the silhouettes are dimmed to 45% |

## Not reached, and where I deviated

- **Item 14 ("Watch a live run" drives the diagram): not started.** It can only be checked with a live run, which
  sends real transactions and needs your OK.
- **Item 15:** I drew a new silhouette in the hero's sunset palette. I did not use Naz's `gemi.html` ship (the logo
  mark with the four-step chain above it): its "tx ✓" labels are decoration, not real transactions, and its ice-blue
  palette does not match the hero. The hero's sunset colours are unchanged (Naz's note: team decision).
- **Item 17, strings kept:** "…" stays where it is part of a sentence (mock texts 5 and 6 in the panel, the invoice
  page's simulated line, the tenor message). `common.loading` is now the screen-reader label of the placeholders.
- **Item 6, "open by default when the URL already carries a filter": not built.** The page keeps filters in
  component state only; there are no URL filters today. Adding them is a new feature, not polish.
- **Item 6, "show 5, fade the last": coded, not seen.** Fuji has 6 open listings and the rule is "if N ≤ 6 show all".
- **Item 1, ✱ inside a row:** the ✱ on a marketplace row and on a funder row sits inside the row's own button, so it
  is a plain mark with the tooltip, not a second button (nested buttons are invalid HTML). The page's bottom line and
  the ✱ next to the disclaimer open the panel.
- **Item 1, "Team sample":** the words are no longer on each row (OVERNIGHT_NOTES amendment E put a tag there). Each
  team row carries ✱ with the tooltip and screen-reader label "Simulated in this demo: Team sample"; one legend,
  "✱ Team sample", sits above the table next to the count; the disclaimer still says "Listings are demo samples". A
  juror's own listing shows no ✱, so the page stays honest row by row (note 18). On the funder page the bottom line
  now ends with "· team sample listings".
- **Item 8, side effect:** the header no longer carries the "No browser wallet found" message, so the connect cards
  say it themselves (exporter and buyer connect card, the funder's fund card, the pool's deposit card). Before, those
  cards showed no button and no reason. If you want it gone from the cards too, say what they should show instead.
- **Item 5 on desktop:** with item 10 the fund card sits in the right column, next to both lists. On a phone the
  order is funded, open to fund, fund card. I added "Show all (N)" under the three open invoices as well: the
  marketplace holds only opted-in listings, so an unlisted confirmed invoice would otherwise be unreachable here.
  "See all N" uses the marketplace's own count of open listings.
- **Item 10, buyer page:** one 760px column (the fallback). It has no context block to fill a second column.
- **Item 11, reveal:** nothing is hidden on load. The visitor's first scroll hides the sections still below the fold,
  and each appears as it comes into view. A page that is never scrolled (JavaScript off, a full-page headless
  screenshot) shows everything. A scroll listener, not an IntersectionObserver: an observer stays silent in a page
  that is scrolled but not painted. Off under reduced motion.
- **Item 12:** `/marketplace` is a static page, so `MCP_ENABLED` is read at build time. On Vercel a change to the
  variable needs a redeploy anyway; the route itself still checks at request time.
- **Item 13:** `.role-glow` now fades to transparent instead of to the background colour, so the grid shows through.
  The glow is 7% opacity.

## Strings: every change, before → after

Shortened or reworded:

| Key | Before | After |
|---|---|---|
| `simulated.here.seller` | Here: no document check · USDC payout · test USDC | no document check · USDC payout · test USDC |
| `simulated.here.buyer` | Here: the team plays the buyer · test USDC | the team plays the buyer · test USDC |
| `simulated.here.funder` | Here: no funder KYC · USDC payout · test USDC | no funder KYC · USDC payout · test USDC |
| `simulated.here.funder`, marketplace on | (same) | no funder KYC · USDC payout · test USDC · team sample listings |
| `simulated.here.pool` | Here: no participant KYC · test USDC | no participant KYC · test USDC |
| `simulated.here.invoice` | Here: team wallets sign demo steps · … grace · test USDC | team wallets sign demo steps · … grace · test USDC |
| `marketplace.here` | Here: self-reported labels · hand-filled funder allowlist · test USDC | self-reported labels · hand-filled funder allowlist · test USDC |
| `home.flowLead` | The simplest path, and the one you can try below. Each step is one real transaction on Avalanche Fuji, signed by a different role. | Each step is one real transaction on Avalanche Fuji, signed by a different role. |
| `home.steps[0].text` | Amount, buyer, due date and discount. Only the invoice's fingerprint goes on-chain. | Only the invoice's fingerprint goes on-chain. |
| `home.steps[2].text` | An allowlisted funder pays the discounted amount in USDC; it reaches the exporter in the same transaction. | An allowlisted funder pays the discounted amount in USDC, in one transaction. |
| `pool.rules` → `pool.how` | Pool rules and limits | How the pool works |

Each `here` line now follows "✱ Simulated in this demo:" and ends with "See all →".

Replaced on screen (the old key is still in `en.ts`, unused):

| Where | Before | After |
|---|---|---|
| Funder list title | `investor.available`: Invoices you can fund | `investor.openNow`: Open to fund now |
| Funder link | `marketplace.discover`: Discover listed receivables on the Peshin Marketplace → (top of page) | `investor.seeMarketplace`: See all N in the marketplace → (under the list) |
| Live-run card | badge "SIMULATED · team wallets play all three roles" | ✱ Simulated · team wallets play all three roles |
| Invoice history step | badge "SIMULATED" | ✱ Simulated |

Moved, wording unchanged:

- `home.roles` (the three roles are three separate wallet accounts…): from under the step cards to the bottom of the
  "With one wallet, in 2 minutes" card.
- `pool.lead`, `pool.history.lead`, `poolCheck.lead`, `poolCheck.fixed`: into "How the pool works" (closed). The pool
  page has no lead paragraph any more. `home.notManager` stays at the top, word for word.
- `simulated.roles`: from the closed box on each role page into the panel, under "On this page".

New:

- `simulated.mark`: "Simulated in this demo: <title>" · `simulated.line`: "Simulated in this demo" ·
  `simulated.seeAll`: "See all" · `simulated.onThisPage`: "On this page" · `simulated.elsewhere`: "Elsewhere in the demo"
- `common.showAll`: "Show all (N)" · `marketplace.activeFilters`: "N active" · `poolCheck.capsLabel`: "Caps fixed in the contract"
- `marketplace.mcpTitle`: "MCP endpoint for a funder's own tool" · `mcpTools`: "Four read-only tools:
  list_receivables, get_receivable, pool_summary, portfolio_stats." · `mcpLimits`: "It sends no transactions and
  serves no private data."
- `home.flow.*` (diagram): "1 · registers the invoice", "2 · confirms the debt", "3 · pays the exporter",
  "4 · pays at maturity", "Invoice #1", "97 USDC", "99.70 USDC", "0.30 USDC platform fee", and the caption
  "Illustration, not live data. The amounts are those of invoice #1 on Fuji: 100 USDC face, 97 paid to the exporter,
  99.70 back to the funder, 0.30 platform fee." (README §3.2, receivable #1.)

Not touched: `notManager`, the on-chain / off-chain lists, every number, every mock text, the marketplace disclaimer.

## README lines that are no longer true (proposed, not committed)

1. §7, marketplace caption: `each tagged "Team sample"` → `each marked with an amber ✱ (tooltip "Simulated in this
   demo: Team sample")`.
2. §13, last paragraph: `mock 8 is shown on the home page only` → `every page ends with a line naming its own mocks,
   and that line opens a panel listing all nine`.
3. §7, exporter caption and §9 web app row: still true.
4. Anything that describes the pool's share price history as four cards: it is now a chart with the four cards
   under it. `r-pool.png` and `r-home.png` (hero ship) need retaking for Tier 3 as well.

Screenshots in §7 to retake (all show the old radii, boxes and pills): `r-home.png`, `r-home-mobile.png`,
`r-pool.png`, `r-seller.png`, `r-invoice10.png`, `r-funder.png`, `marketplace-desktop.png`,
`marketplace-funder-selected.png`, `marketplace-filtered.png`, `marketplace-invoice-listed.png`,
`marketplace-mobile.png`, `live-run.png`, and the four `*-nowallet.png`. The pool, invoice, funder and exporter
pages are two columns on desktop now, so their framing changes too.

## Verified

- `.next` deleted, then `npm run build`: passes, same 14 routes. Typecheck, `npm run lint`, `node scripts/contrast.mjs`,
  `npm run test:mcp` (20 of 20): pass.
- `node scripts/check-submission.mjs`: exits 1 with two problems (README "Demo video" row and
  `hackathon.json → links.demoVideo`). `main` gives the same two; nothing new from this branch.
- The clean build and all four checks were rerun after the last commit, each with its exit code read: all 0.
- Local dev build against live Fuji, no wallet, marketplace and MCP on: home, exporter, buyer, funder, pool,
  marketplace and invoice (#1, #6, #27) at 1440px and 375px. No horizontal scroll. The panel opens from a ✱ and from
  the line, lists the page's mocks first, and closes with Escape. The filter box opens and counts ("1 active",
  "1 of 6 open listings"). The marketplace table fits its 1078px box. The MCP note shows.
- Phone order, measured by position on screen at 375px. Pool: share price, caps, history, deposit card, "Would this
  be funded?", funded invoices, "How the pool works". Invoice: amounts, History, next step, parties, simulated line.
- The diagram's amounts against `/invoice?id=1`: 100.00 face, 97.00 to the exporter, fee 0.30, net profit 2.70.
- Reveal: headless Chrome `--dump-dom` of the home page has no hidden section. With scroll events sent by script:
  4 sections hidden after the first scroll, 3 mid-page, 0 at the bottom.
- Hydration: the first version of the panel caused a hydration error on the home page ("Try it now" card);
  `2a6330d` removed it, and the next home loads logged none.

## Not verified

- **Tier 3:** the chart, the skeletons and the ship were looked at in the dev build at 1440px and 375px, no wallet.
  The ship's sailing and bob were not seen moving (the preview pane does not animate; I placed the ship by hand to
  look at it). The green check after a confirmed transaction was not seen at all: it needs a transaction. The
  clean build and the four checks were rerun after the last Tier 3 commit: all exit 0.

- **Anything with a wallet connected.** The preview browser has no wallet: the exporter form in two columns, the
  pool's deposit / withdraw card, "Invoices I funded" with more than six rows, the not-approved cards. The handlers
  are unchanged in the diff (`ActionButton`, `useTx`, `dep.run`, `wd.run`, `run(step, id)`), but nobody clicked them.
  No transaction was sent and "Watch a live run" was not started.
- **Motion.** The preview pane ran in the background, where the browser does not animate. Hover lift, press, the
  diagram loop, the reveal and the glow were checked as CSS and in their resting state only. Under reduced motion
  the diagram's amounts rest on their arrows (that state was seen).
- **Console errors, not clean.** The console shows many "Failed to load resource: net::ERR_FAILED" entries. They are
  requests to `api.avax-test.network` (the rate limit above); the pages still filled in through the fallback RPC. I
  could not separate them per page, so "no console errors on every page" is not shown.
- The reveal and the "5 rows, last one fading" cut with real scrolling and real data (see above).
- The MCP note being absent with `MCP_ENABLED` unset (it is a plain `{mcp && …}`; not loaded that way).
- 390px exactly (the preset is 375px), Firefox, Safari, a production deploy.
- The flow diagram is hidden below 768px (the step cards carry the same content there).

## Local files outside the repo

- `C:\dev\hackathons\4vision\.claude\launch.json`: preview config (dev server on port 3100).
- `web/.env.local` in this worktree (gitignored): a copy of the main tree's, plus `NEXT_PUBLIC_LISTINGS_ADDRESS`
  (the public registry address from README §3.1) and `MCP_ENABLED=1`.
