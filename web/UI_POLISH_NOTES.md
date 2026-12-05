# UI polish notes (branch `ui-polish`, 5 Dec 2026)

Worktree `../radyosu-defi-ui`, branch `ui-polish`, 13 commits on top of `main` at `ab79bfd`. Not pushed, not merged,
not deployed. Work ran 13:10 to 13:40 Istanbul; Tier 1 and Tier 2 are done, Tier 3 is not started.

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

Commits are not strictly one per item: `en.ts` and `globals.css` are shared, and hunks could not be staged
separately. The strings for items 7, 9 and 11 landed in the commits for 5 and 12.

## Not reached, and where I deviated

- **Tier 3 (items 14 to 17): not started.**
- **Item 6, "open by default when the URL already carries a filter": not built.** The page keeps filters in
  component state only; there are no URL filters today. Adding them is a new feature, not polish.
- **Item 6, "show 5, fade the last": coded, not seen.** Fuji has 6 open listings and the rule is "if N ≤ 6 show all".
- **Item 1, ✱ inside a row:** the ✱ on a marketplace row and on a funder row sits inside the row's own button, so it
  is a plain mark with the tooltip, not a second button (nested buttons are invalid HTML). The page's bottom line and
  the ✱ next to the disclaimer open the panel.
- **Item 1, "Team sample":** the words are no longer visible on the rows. They are the tooltip and the screen-reader
  label ("Simulated in this demo: Team sample"). The disclaimer above the table still says "Listings are demo samples".
- **Item 5 on desktop:** with item 10 the fund card sits in the right column, next to both lists. On a phone the
  order is funded, open to fund, fund card. I added "Show all (N)" under the three open invoices as well: the
  marketplace holds only opted-in listings, so an unlisted confirmed invoice would otherwise be unreachable here.
  "See all N" uses the marketplace's own count of open listings.
- **Item 10, buyer page:** one 760px column (the fallback). It has no context block to fill a second column.
- **Item 11, reveal:** a scroll listener, not an IntersectionObserver. An observer stays silent in a page that is
  scrolled but not painted, which left sections hidden in the preview pane. Nothing is hidden when
  `navigator.webdriver` is set, when the page is not visible, or under reduced motion.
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
- Local dev build against live Fuji, no wallet, marketplace and MCP on: home, exporter, buyer, funder, pool,
  marketplace and invoice (#6, #27) at 1440px and 375px. No horizontal scroll, no console error on the last load of
  each page. The panel opens from a ✱ and from the line and closes with Escape. The filter box opens and counts
  ("1 active", "1 of 6 open listings"). The marketplace table fits its 1078px box. The MCP note shows.

## Not verified

- **Anything with a wallet connected.** The preview browser has no wallet: the exporter form in two columns, the
  pool's deposit / withdraw card, "Invoices I funded" with more than six rows, the not-approved cards. The handlers
  are unchanged in the diff (`ActionButton`, `useTx`, `dep.run`, `wd.run`, `run(step, id)`), but nobody clicked them.
  No transaction was sent and "Watch a live run" was not started.
- **Motion.** The preview pane ran in the background, where the browser does not animate. Hover lift, press, the
  diagram loop, the reveal and the glow were checked as CSS and in their resting state only. Under reduced motion
  the diagram's amounts rest on their arrows (that state was seen).
- The MCP note being absent with `MCP_ENABLED` unset (it is a plain `{mcp && …}`; not loaded that way).
- 390px exactly (the preset is 375px), Firefox, Safari, a production deploy.
- The flow diagram is hidden below 768px (the step cards carry the same content there).

## Local files outside the repo

- `C:\dev\hackathons\4vision\.claude\launch.json`: preview config (dev server on port 3100).
- `web/.env.local` in this worktree (gitignored): a copy of the main tree's, plus `NEXT_PUBLIC_LISTINGS_ADDRESS`
  (the public registry address from README §3.1) and `MCP_ENABLED=1`.
