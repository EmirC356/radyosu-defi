# Overnight notes, night of 4 → 5 Dec 2026 (web/)

Last night's log (3 → 4 Dec) is kept unchanged further down, below the line.

## 1. Rollback first: how to switch the marketplace off

The whole marketplace depends on one build-time setting, **`NEXT_PUBLIC_LISTINGS_ADDRESS`**.

- **Off (the default).** Leave it unset, or remove it on Vercel and **redeploy**. A `NEXT_PUBLIC_` value is baked
  in at build time, so the change only takes effect after a redeploy. With the setting unset:
  - `/marketplace` and `/api/marketplace` return **404** when opened directly;
  - there is no nav link, no listing controls, no mock 9, no "Team sample" labels and no marketplace link on the
    Funder page.
- **How this was checked (in every review pass).**
  - I built the `pre-marketplace` tag and the current code (setting unset) side by side.
  - I compared the rendered HTML of 9 pages, with and without a wallet: `/`, `/seller`, `/buyer`, `/funder`,
    `/pool`, `/invoice?id=6`, `?id=22`, `?id=28` and a 404.
  - Result: **identical, 0 differences.** One behaviour change does apply with the switch off: the shared
    transaction box's Try again / Dismiss no longer submit the form around them (`11d4f6e`, a bug fix, §6.22). It
    doesn't change any rendered page.
  - `/marketplace`, `/api/marketplace` and `/api/marketplace?format=json` return 404 on both builds.
- **Hard rollback (code).** All the marketplace code is in the web-only commits after the tag (list in §3).
  - Run `git restore --source=pre-marketplace --staged --worktree -- web/src`, then commit.
    - This puts `web/src` back exactly as at the tag, deleting the 8 files the marketplace added.
    - It leaves the README, the screenshots and these notes alone.
    - Tested in a throwaway clone: afterwards `web/src` has no difference from the tag.
  - Do **not** use `git checkout pre-marketplace -- web/src`: it would keep the 8 added files, and the build would
    break.
  - Nothing was pushed or deployed.
- **Tag.** `pre-marketplace` points at `a3a86b3`: Step 0 plus Naz's v2 list, before any marketplace code
  (amendment A).

## 2. Settings for Ada on Vercel

Only once Emir says the marketplace goes live:

| Name | Value | Environments |
|---|---|---|
| `NEXT_PUBLIC_LISTINGS_ADDRESS` | `0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE` | Production (and Preview if wanted) |

Order: **push `main` first** (Vercel builds from GitHub; the marketplace code isn't there yet), then set the
variable, then **redeploy** (without the build cache, to be safe).

- Nothing else changes: no new key and no new server secret.
- The endpoint reads the chain through the same public RPC list as the demo routes: `FUJI_RPC_URL` /
  `FUJI_RPC_FALLBACK_URL` if set, otherwise the public Fuji RPC.
- To switch it off again, remove the variable and redeploy.

## 3. What's built (all commits in web/ only, as Emir, no Claude lines; nothing pushed)

**Step 0** (the work that was uncommitted when tonight started):
- `d93ec85`: logo and favicon.
- `ebb89f0`: no annual rate under 30 days.
- `cef06fe`: "Would this be funded?" on /pool, the recourse pill, the phone layout.
- `8b17229`: pool section on the home page, the no-wallet live-run link, the wallet warning in one place.

**Naz's v2 list** (`naz/2026-12-04_site_hatalari_v2.md`):

| Commit | What it does | Naz items |
|---|---|---|
| `b2a77bf` | Coral logo and tab icon (`icon-mercan.svg`, `logo-mercan.svg`); `favicon.ico` (32×32); sharing title and description (`openGraph`, `twitter`); footer link to github.com/EmirC356/radyosu-defi | Task 1, 16 to 18 |
| `27f047f` | Share-price history on /pool, read live at each historical block (see §4); pool rules open by default | 2, 9 |
| `6e46169` | Invoice page: no countdown on repaid or defaulted invoices; after a recourse repayment it says "Repaid by the exporter under recourse, after default." | 12, 13 |
| `a3a86b3` | Pool wording from PROJE.md everywhere; "on open-account terms"; Naz's intro sentence; pill "Repaid after default (recourse)" | 3, 5, 11, pool wording |

Naz items not on that table:
- Already done in Step 0: 4, 6, 7, 8.
- Left as asked: 10 ("Export today. Get paid today." stays) and 14 (no change needed).
- Skipped as asked: 15 and 19.
- Not made: the 1200×630 sharing image. Naz prepares it; the sharing title and description are in place.

**Marketplace** (after the tag):
- `e4f3012`: the switch `NEXT_PUBLIC_LISTINGS_ADDRESS`, the ListingRegistry ABI (copied from
  `radyosu-defi-marketplace/contracts/abi/ListingRegistry.abi.json`), one chain reader (`lib/listings.ts`), and one
  set of filters and sorting shared by the page and the endpoint, so the two can't disagree.
- `f8acfc3`: `GET /api/marketplace`.
  - JSON only; `?format=csv` gets a 400 "JSON only" (amendment D).
  - Query parameters: `country`, `sector` (1–9), `minAmount`, `maxAmount`, `minTerm`, `maxTerm`,
    `status` (registered|confirmed), `sort` (listed|amount|term|rate|discount), `order` (asc|desc).
  - A malformed parameter gets a 400 that names it.
  - Read from the chain on request, cached 15 s, with an in-flight dedupe.
  - Rate-limited like the demo routes: 30 a minute per IP, 429 with `Retry-After`. There was also a global cap of
    600 an hour; review pass 4 removed it (see §6.8).
  - No keys; CORS `*`; 404 when the switch is off.
- `9d33502`: `/marketplace`.
  - The exact disclaimer (amendment C) and mock 9.
  - Filters: country, sector, status, amount range, term range, sort, order.
  - Table columns: face amount (with a "Team sample" tag), term, discount and implied annual rate, buyer country,
    sector, status, listed date, invoice link.
  - Two honest empty states: nothing listed, or nothing matching the filters.
  - The fund panel (see §6) and the "Data access" section with the endpoint address and two example `curl` calls.
  - Nav link "Marketplace", only when the switch is on.
- `c3ecb50`: Invoice page, "Peshin Marketplace" card.
  - Shows the listing state (country, sector, who listed, date).
  - For the exporter or buyer only: the **"List on Peshin Marketplace"** form (buyer country from a fixed list of
    real ISO codes, sector 1–9) and **"Remove from Peshin Marketplace"**. Never "publish".
  - Shows the public-chain note.
- `259a546`: Funder page, with the switch on only.
  - A link "Discover listed receivables on the Peshin Marketplace".
  - A "Team sample" tag on #22–#27 (amendment E), matched by the registry's `publishedBy` = the team key.
- `5d62e79`: review fixes (chain id from config, a dead null check).
- `aa997db`: review pass 3 removed one unused string.
- `5bb7895`: review pass 4 fixes:
  - with the switch off, every HTTP method on `/api/marketplace` is a 404 (before, `OPTIONS` answered 204 and
    `POST` 405);
  - per-IP limit only;
  - no List form when the listing can't be read.
- `1e2c66b`: review pass 5 fixes:
  - the List form and the Remove button each own their transaction state, so after list then remove, the old
    "confirmed" result no longer reappears under the other button (the toast still shows each confirmed
    transaction);
  - the chosen country stays in the country filter after its last listing leaves, instead of the select showing
    "Any" while still filtering.
- `4b3ee69`: review pass 6 fixes:
  - each row is built on its own, and a row with a due date JavaScript can't represent (anyone can register one) is
    left out. Before, a single such listing crashed `/marketplace` and made `/api/marketplace` answer 502 until its
    seller or buyer removed it. Unit-tested with due dates 1e13 and 2^64−1: those rows are left out, the normal one
    stays.
  - a failed 15 s refresh keeps the last known listing state and its List or Remove control (React Query keeps the
    data); only a failed *first* read hides them.
- `cd6806e`: review pass 7 fix. When a 15 s refresh fails, `/marketplace` keeps the last rows on screen with
  "Couldn't refresh from the network just now; showing the last read." Before, the table disappeared while the
  count and the fund panel stayed.
  - Tested by blocking every RPC call from the page after it loaded: the table, the count and the panel stay, and
    the hint shows.
- `6eb5550`: review pass 8 fixes:
  - the due-date cap from pass 6 was 1000× too low: it dropped listings due after 2243 instead of only those past
    JavaScript's date limit. Unit-tested: a 2301 due date is kept, the limit itself is kept, one second past it is
    left out;
  - the CORS preflight now also allows request headers.
- `2e51e18`: review pass 10 wording fixes:
  - "approved funders (licensed factoring companies, in production)" instead of stating licensed companies use it
    today;
  - "1 open listing" and "1 day" in the singular;
  - the waiting-for-buyer note no longer says the listing ends at confirmation;
  - the "listed but not shown" note gives the real reasons (funded, repaid, defaulted or past due);
  - the box summary names the hand-filled funder allowlist mock it actually shows.
- `832dd3b`: review passes 11–12 fixes:
  - sorting by rate puts rows with no annual rate (terms under 30 days) last in both orders, not first as the
    "lowest";
  - the rate column says "exporter's annual cost", so it isn't confused with the funder's net rate in the fund card;
  - after a failed chain read, the endpoint waits 5 s before trying the RPC again. Tested with a dead RPC: the first
    call 502 in 1.2 s, the next two 502 in milliseconds, a retry after 6 s;
  - no "can't be listed" line before the listing state is read.
- `b718b48`: screenshots retaken after those fixes.
- `3fab31a`: review pass 14 fixes:
  - **the whole table row now picks an invoice** (pointer cursor, hover). Before, only the amount text did, and
    nothing showed it was clickable. Tested by clicking the Sector cell;
  - changing or clearing a filter drops the selection, so a hidden row doesn't come back selected;
  - plainer notes: "Click a row to see whether you can fund it."; the stale note no longer promises a 15 s retry
    (browsers pause it in background tabs).
- `3c54654`: review pass 16 fixes:
  - pass 14's "a filter change drops the selection" also fired on Sort, Order and every keystroke, which could
    close the fund panel during a pending Fund. Now the pick is dropped **only when its row is filtered out**.
    Tested: sort, order and typing keep it; hiding the row drops it; clearing the filters doesn't bring it back;
  - the row button's accessible name now includes the amount and the sample tag;
  - "can't be listed" now names the past-due case; the lead says listing happens from the invoice page.
- `11d4f6e`: review pass 18 fix, **outside the marketplace too**: the transaction status box's **Try again** and
  **Dismiss** buttons had no `type`, so inside a form they submitted it. On the List form, Dismiss after a
  confirmed listing started `publish` again; on the **Seller page register form** (same pattern), Dismiss after a
  confirmed registration would start a second `register`. Now `type="button"`. One attribute in `TxStatus.tsx`.
- `505459f`: review passes 17 and 18 fixes:
  - **the pick rule, third version:** the fund panel shows only while its row is visible. A filter that hides the
    row keeps the pick, so it comes back with the row (typing "25" in "Amount up to" passes through "2", which hid the
    row and dropped the pick); a row that leaves the listings (removed, funded, past due) drops it, so a relisted
    invoice can't reopen its Fund card unasked. Tested: sort, order, typing keep it; max amount 0 hides the panel,
    widening brings it back; a sector filter hides it, Clear filters brings it back;
  - the exporter or buyer of a confirmed listing no longer sees the red "not an approved funder" notice next to
    the fund card's "this is your own receivable" one (tested: the sample's buyer now sees only the latter);
  - a visitor with no wallet on an unlisted invoice reads "Connect the exporter's or buyer's wallet to list it."
    instead of "Only this invoice's exporter or buyer can list it";
  - page title "Receivables open to funders" (was "waiting for a funder", but rows waiting for the buyer show too).
- `b58c85d`: review pass 20 fixes (accessibility):
  - the fund panel has its own heading, "Invoice #24 · 18 USDC". Picking a row (click or keyboard) moves focus to
    it and scrolls it to the top of the screen. Before, a screen-reader user heard only "pressed" and had to tab
    past every remaining row, and a sighted user could miss the panel opening below the fold. Tested: Enter on the
    #24 row button puts focus on the heading, which sits at the top of the viewport; heading navigation now lists
    it;
  - the listing count is a polite live region, so a filter change is announced;
  - the order labels read "Newest first / Oldest first" when sorting by listed date.
- `5d6b653`: review pass 22 fixes, all in the fund panel:
  - its heading carries the "Team sample" tag for the team's samples (before, only the row above said so);
  - on another network the panel itself says "Your wallet is on another network" (the card has no button there, and
    the header's banner had just been scrolled out of view). Tested with the test wallet on chain 1: notice shown,
    no Fund button; on Fuji: no notice, Fund button;
  - no smooth scroll when the system asks for reduced motion (CSS can't switch off a scripted smooth scroll).
- `493d629`: the comment in `listings.ts` now says the ListingRegistry facts live on the contracts session's
  `marketplace` branch (`contracts/INTERFACE.md` on `main` has no registry section yet).
- `ba7a817`: review pass 24 fix: on the invoice page, an exporter or buyer whose wallet is on another network now
  reads "Peshin runs on Avalanche Fuji (chain 43113). Nothing can be sent until you switch." on the listing card,
  instead of a card with no button and no reason. Tested with the #28 seller's wallet on chain 1.
- `7f12318`: review passes 25 and 26 fixes:
  - both wrong-network lines (fund panel, listing card) now use the header banner's own test (connected and on
    another chain). Before, while a remembered wallet was still reconnecting, someone on Fuji could briefly read
    "wrong network";
  - the fund panel heading shows a focus ring when focus lands on it from the keyboard;
  - the hint reads "Select a row to see whether you can fund it." (keyboard users select with the row's button).
- Screenshots retaken at `7f12318` (desktop, filtered, mobile, invoice listed, funder selected). The full-page
  "funder selected" shot is taken after scrolling back to the top, since a pick now scrolls to the panel.

## 4. What was verified, and how

Setup: a production build (`next build` + `next start`) against **live Fuji**, driven by Playwright in headless
Chrome.
- A test EIP-6963 wallet in the page hands transactions to a local signer.
- The signer (my scratchpad, port 8546) holds the demo keys from `.env.local` and three test keys made tonight.
- No key was printed or written to the repo.

**Setting ON** (address `0x41A9…a3cE`), run in every review pass, same results:
- **The six seeded listings:**
  - #22 DE/Textiles, #23 IT/Automotive, #24 GB/Machinery, #25 US/Furniture, #26 NL/Food, #27 AE/Steel;
  - all Confirmed, all tagged "Team sample";
  - the endpoint says `teamSample: true`, `chainId: 43113`.
- **Every filter and sort, page vs endpoint vs chain** (the page is clicked through; the endpoint gets the same
  query). All match:
  - `country=DE` → [22]; `sector=3` → [24];
  - `status=confirmed` → all 6; `status=registered` → none, with "No open listing matches these filters.";
  - `minAmount=16` → [27,26,24,22]; `maxAmount=15` → [25,23];
  - `minTerm=60` → [27,26,25]; `maxTerm=45` → [23,22];
  - `minAmount=15&maxTerm=80&sort=amount&order=asc` → [23,24,22];
  - `sort=rate`, `sort=term&order=asc` and `sort=discount` → the expected orders.
- **Endpoint errors and limits:**
  - `?format=csv` → 400; `?sector=12` → 400;
  - 34 calls in a row → 429 from the 31st call within the minute, `Retry-After: 47`.
- **Disclaimer:** the exact amendment C text; mock 9 is on the marketplace page and on the home list (9 mocks).
- **Invoice #22:** "Listed · buyer in Germany · Textiles and apparel · by the exporter on December 5, 2026", plus
  the public-chain note.
- **Funder page:** 6 "Team sample" tags and the marketplace link.
- **Fund panel on a confirmed sample (#26):**
  - The approved funder (demo funder) sees "Fund 19.47 USDC". It was **not clicked**, to leave the samples alone.
  - A non-funder (test wallet) sees no fund button and the notice "This wallet is not an approved funder…".
  - The sample's own buyer sees no fund button.
  - No wallet: the panel shows "Connect your wallet to continue." with the connect buttons.
  - Wrong network: **not tested on this page.** The code uses the Funder page's own fund action, which shows
    nothing off Fuji and relies on the site-wide wrong-network card under the header.
- **List and unlist once, with my own receivable** (amendment budget: own receivable, samples untouched):
  1. Test wallet sellerB `0x0430…A802` registered **#28** (1 USDC, 2%, 60 days, buyer = demo buyer):
     `0x629b8f2836dfd4d0cc5884489fd1a4509035647bf36fefa88c03478018518eac`.
  2. Listed through the UI, Poland / Electronics:
     `0x4186b2055d2a2b2a7a874602b0d545202849fcba096cd168b556d910eea71062`. The marketplace showed 7 rows, #28 as
     Registered "by the exporter", not a sample.
  3. Removed through the UI: `0xabbd3c2214f78e67b1189a72a3e221f884403f174dd6f436131c82fa61582863`. Back to 6 rows.
  - Total: 3 Fuji transactions from a test wallet, **0 demo runs** (budget was 2).
- **Hydration:** no console errors on `/`, `/marketplace`, `/funder`, `/invoice?id=22` and `/pool`, with and
  without a wallet.
- **Clean builds:** `.next` deleted, then the production build, typecheck and lint all pass, with the setting **on
  and off**, in every review pass.
  - Typecheck runs after the build. With `.next` deleted, `tsc` alone can't find Next's generated
    `RouteContext` / `LayoutProps` types. That predates tonight.
- **Naz items:** the share-price history reads `convertToAssets` at blocks 62051262, 62051274, 62051812 and
  62051817 on the public RPC and returns exactly 1.000000, 1.001079, 0.962280 and 1.002159, each with its
  transaction link. If the RPC can't serve past state, the four values show labelled "Recorded on 4 Dec 2026 and
  not live".
- **Screenshots** (`web/screenshots/`):
  - `marketplace-desktop.png`, `marketplace-filtered.png`, `marketplace-mobile.png`;
  - `marketplace-funder-selected.png`, `marketplace-invoice-listed.png`;
  - `marketplace-own-listed.png`, `marketplace-invoice-own-listed.png`, `marketplace-own-removed.png`.

## 5. What was NOT verified

- **Funding from the marketplace:** not clicked. It is the same `FundCard` and contract call as the Funder page,
  which was verified on earlier nights, but not from this page.
- **Real browser wallets:** Core and MetaMask were not driven; every transaction went through the test wallet.
- **On Vercel:** nothing was deployed. Not tested there:
  - the rate limit and the 15 s cache are per server instance on Vercel (best effort, like the demo routes);
  - `x-real-ip` handling; on localhost every caller shares one bucket.
- **The registered (not yet confirmed) fund-panel state,** "The buyer hasn't confirmed this invoice yet", was seen
  only while #28 was listed, not after a buyer confirmed it.
- **A listing by the buyer** (rather than the exporter): the contract allows it; not exercised.
- **The sharing preview:** not checked in WhatsApp or LinkedIn (needs a deploy and Naz's image).
- **Tonight's late fixes, checked by reading only:** the Try again / Dismiss buttons (`11d4f6e`) were never clicked
  (they need a finished or failed transaction); the reconnect false-alarm fix (`7f12318`) was not reproduced (it
  needs a slow wallet reconnect).
- **Accessibility:** checked with Playwright (focus lands on the panel heading, the heading list, accessible names,
  the live region's attribute), not with a real screen reader; the new focus ring was not looked at.

## 6. Decisions for Emir (all chosen as the option that changes least and is easiest to undo)

1. **What counts as "open".** A row is open when it is listed **and** the receivable is Registered or Confirmed
   **and** not past due.
   - The registry does not remove a listing when the receivable is funded, repaid or defaulted (INTERFACE.md), so
     funded ones are filtered out on read.
   - Past-due ones can no longer be confirmed or funded, so they are filtered out too.
2. **Registered (not yet confirmed) listings are shown.** Their panel says the buyer hasn't confirmed yet. Only
   Confirmed rows get the Fund button.
3. **The fund action is the existing `FundCard`** (same contract call, same checks) placed under the selected row.
   - One button for the whole discounted amount.
   - No offers, no bidding, no splitting anywhere (amendment F).
   - Non-funders get a red notice saying why. The invoice's own seller or buyer gets the existing "own invoice"
     notice; the sample's buyer, not being a funder, sees both.
4. **"Team sample"** means the listing's `publishedBy` equals the market owner (the team's test key, mock 8).
   - That is the same rule on the marketplace and on the Funder page, and it labels exactly #22–#27.
   - A listing by anyone else is not labelled.
5. **The country list in the listing form is fixed:** 34 real ISO codes, common destinations for Turkish exports,
   sorted by name.
   - The contract only checks for two capital letters; the page doesn't offer free text.
   - The marketplace's country filter offers only the countries that are actually listed.
6. **The implied annual rate is blank under 30 days**, the same rule as the rest of the site.
7. **Listing controls show only to the receivable's exporter or buyer, on Fuji, and only while listable**
   (Registered or Confirmed and not past due). Others see "Only this invoice's exporter or buyer can list it or
   remove it."; a visitor with no wallet reads "Connect the exporter's or buyer's wallet to list it."; a party on
   another network reads the wrong-network line (`ba7a817`, `7f12318`).
   - The contract allows listing a past-due receivable; the page hides it.
   - The "remove" button shows to either party while the receivable is listed, whatever its status, so a stale
     listing can always be cleaned up.
8. **The endpoint:**
   - JSON only (amendment D), `Cache-Control: no-store` to callers (the 15 s cache is on the server), CORS open
     (read-only public data);
   - unknown parameters ignored, malformed known ones are a 400;
   - the same IP rule as the demo routes: only Vercel's `x-real-ip` is trusted;
   - **per-IP limit only, no global cap.** The 15 s cache already bounds chain reads to about four a minute, and a
     global cap would let one caller lock everyone else out for an hour.
9. **The 404 when the switch is off.** The page uses `notFound()` at build time; the route returns 404 at request
   time for **every** method (GET, HEAD, OPTIONS, POST, PUT, DELETE), the same as the tag. Tested on both builds.
   With the switch on: `OPTIONS` 204 with CORS headers, other methods 405.
   - **One known gap, left on purpose:** with the switch off, `GET` and `HEAD` on the `/marketplace` *page* give
     404 as at the tag, but `POST`, `PUT`, `OPTIONS` and `DELETE` give **405** (the tag: 404). Next serves the
     built not-found page as a static page, and static pages refuse other methods.
   - No browser ever sends those to a page. The only fix is a new `src/proxy.ts` matching `/marketplace` that
     answers 404 to non-GET methods while the switch is off: about 10 lines, but a new request hop.
   - The same applies to the API with methods Next itself refuses before our code runs: with the switch off,
     `PROPFIND` gives 400 and `TRACE` 500 (the tag: 404). The 7 standard methods all give 404.
   - I took the safer option and left it. Say if you want the proxy.
10. **The marketplace page is wider (1120 px)** than the other pages, so the table fits on a laptop. On a phone the
    table scrolls sideways.
11. **The share-price history** reads each value live at its block. If the RPC can't, it falls back to the
    recorded values with the "recorded, not live" label.
12. **favicon.ico** is a 32×32 PNG of `icon-mercan.svg` inside an ICO file. `icon.svg` stays the main tab icon.
13. **Test receivable #28** (1 test USDC, from test wallet sellerB to the **demo buyer**) stays on-chain as
    Registered and unlisted. There is no cancel.
    - It will show in the demo buyer's "waiting for you" list until its due date (about 3 Feb 2027).
    - If that is unwanted on camera, the demo buyer can simply not confirm it; it never reaches the marketplace.
    - I chose the demo buyer so the listing test touched no sample and needed no extra funding.
14. **Not touched:** the `pre-marketplace` tag stays where amendment A put it; `README.md`, `hackathon.json` and
    `contracts/` were not touched by me.
    - Another session committed README and hackathon.json changes on `main` in between my commits tonight:
      `9ee6974`, `fff48ec`, `91dec74`, `49e2e7e`, `afc493f`, `9e7259a`, `b2ada6f`, `1424f1b`, `27749fc`.
    - Its README calls the marketplace "off on the live site", which matches the switch's default.

15. **Known small differences, left as they are:**
    - On the page, a negative or absurd number in a range box simply filters (or empties) the list; the endpoint
      answers 400 for the same input. Valid input gives the same rows on both, as tested.
    - After a successful **Fund** from the marketplace, the invoice leaves the open list on the next read, so the
      fund panel closes with it. The transaction toast and the invoice page still show the result.
16. **If the listing state can't be read** on the first try (RPC error), the invoice card says so and offers no
    List or Remove button, rather than showing "Not listed" and inviting a duplicate listing. A later failed refresh
    keeps the last known state. Neither path was triggered in a browser test.
17. **A rare wording leak, left:** if a List or Remove transaction reverts with no reason the app can decode (a
    wallet or RPC stripping it), the generic error text comes from viem and names the contract function, e.g.
    `The contract function "publish" reverted.` All the registry's own errors have plain-English messages.
18. **Mock 9 is your wording and I kept it:** "the open listings are samples registered by the team". It stops
    being literally true as soon as a juror lists their own invoice. That row then shows without the "Team sample"
    tag, so the page stays honest row by row. If you want, change it to "the team's sample listings are tagged".
    **Morning, 5 Dec: changed at Emir's request** to "listings #22 to #27 are team samples".
19. **Left, low:** on a phone the header scrolls sideways to reach its 5th tab, "Marketplace" (the shared header,
    unchanged). The Funder page links to the marketplace too. If the funder-allowlist read fails, the fund card
    shows no button and no reason; that is the same shared fund action as on the Funder page.
20. **Out of scope, pre-existing:** the invoice page of a receivable with an absurd due date would still fail to
    render (its own page only). That is the old date formatting, not the marketplace, so I left it.
21. **The endpoint during an RPC outage, left:** for 5 s after a failed chain read, `/api/marketplace` answers 502
    rather than serving the rows it read up to 15 s earlier. The page keeps its last rows and says they may be out
    of date; the JSON endpoint doesn't. Serving older rows would need a staleness field in the JSON; I left it.
22. **The one change that also applies with the switch off:** `11d4f6e` (the status box buttons, above). It is a
    bug fix in the shared transaction box, not marketplace code. With the switch off, the rendered pages are still
    identical to the tag (compared, 0 differences); only clicking Try again or Dismiss behaves differently. Neither
    click path was driven in a browser (it needs a finished or failed transaction); verified by reading the code,
    typecheck and build. To undo just this: `git revert 11d4f6e`.
23. **A rare race, left (pass 19, low):** if another funder funds the same invoice while your Fund is still pending
    (approve or fund in flight), the row leaves the list on the next read and the fund panel closes. If your own
    transaction then fails, the page doesn't say so: the toast only announces confirmed transactions (the wallet
    still shows the failed transaction). Likewise, a filter that hides the row mid-fund closes the panel and its
    status; when the row is visible again the button is armed again (a second click would revert). The Funder
    page behaves the same way today (`screens.tsx`, the selection falls to the next invoice). Fixing it means a
    failure variant of the shared toast, i.e. app-wide code; I left it. Needs two funders on one row within ~15 s.
24. **Left, low (pass 24), all in shared code:** the fund panel's wrong-network notice has no switch button of its
    own (the one in the header banner holds the add-network fallback; a second copy means refactoring
    `Wallet.tsx`); the transaction toast has no live role, so a screen reader may miss "confirmed" when the form
    unmounts on the refresh; the shared fund card shows the price to a wallet that can't fund (the notice above it
    says why).
26. **Picking a row scrolls the page to the fund panel** (`b58c85d`, pass 20's accessibility finding). For a
    mouse user every pick moves the table out of view; the heading sits at the top of the screen with the fund card
    below it. I chose it so that the panel is never opened unseen below the fold. To keep focus moving but drop the
    scroll, delete the `scrollIntoView` line in `Marketplace.tsx` (one line).
25. **Left, low (pass 26):** the invoice page of a team sample doesn't carry the "Team sample" tag (the marketplace
    row, the fund panel and the Funder page do). Its "by the exporter" is correct: the samples were registered and
    listed by the owner key as seller.

## 7. Registry: INTERFACE.md vs the interface you specified

The functions match exactly:
- `publish(uint256,bytes2,uint16)`, `unpublish(uint256)`;
- `getListing(uint256) → (bool listed, bytes2 buyerCountry, uint16 sector, address publishedBy, uint64 publishedAt)`.

Differences (all additions or behaviour, none breaking):
- **Events have parameters:** `Published(uint256 indexed id, address indexed publishedBy, bytes2 buyerCountry,
  uint16 sector)` and `Unpublished(uint256 indexed id, address indexed by)`.
- **Extra views:** `market()`, `MIN_SECTOR`, `MAX_SECTOR`. There is no owner or admin.
- **Errors:** `UnknownReceivable`, `NotSellerOrBuyer`, `NotListable(status)`, `InvalidCountry`, `InvalidSector`,
  `AlreadyListed`, `NotListed`, `NotAContract`, `ZeroAddress`. The page maps the user-facing ones to plain English.
- **Behaviour:**
  - `publish` only for Registered or Confirmed;
  - either the seller or the buyer can list and unlist;
  - a listing is **not** removed when the receivable is funded, repaid or defaulted (handled in §6.1);
  - the country check is only "two letters A–Z" (handled in §6.5);
  - there is no past-due check (handled in §6.7).
- The registry's source is on the contracts session's `marketplace` branch (`../radyosu-defi-marketplace`) and is
  **not merged into `main`**. The web app uses only its ABI, copied into `web/src/lib/registryAbi.generated.ts`.

## 8. Needs your approval (not done)

- Push `main` (my web commits plus the other session's README commits) to GitHub.
- Turn the marketplace on: set the Vercel variable in §2 and redeploy, or leave it off for the submission.
- Merge the contracts session's `marketplace` branch (ListingRegistry source and tests) into `main`.
- **The MCP branch** (`mcp`, worktree `../radyosu-defi-mcp`, 3 commits on top of `a3ac535`, not merged, pushed or
  deployed). Its report is at the top of `web/MCP.md` on that branch. In short:
  - finished and verified locally against live Fuji: `/api/mcp` with four read-only tools, `{ data, provenance,
    caveats }` on every result;
  - an SDK client lists exactly 4 tools and calls each; `list_receivables` returns the same ids as
    `/api/marketplace`; `pool_summary` matches `/pool`; `portfolio_stats` matches a hand calculation; 8 unit tests;
  - 404 unless both the marketplace switch and `MCP_ENABLED=1` are set (tested both ways);
  - runs with no keys configured;
  - not tried with the official Inspector, a real AI client or on Vercel.

  To use it: merge `mcp`, set `MCP_ENABLED=1` on Vercel, redeploy. The README lines it would need are listed in
  `MCP.md` §8.

## 9. Review passes

Each pass: re-read the diff `pre-marketplace..HEAD -- web/src`; then, from a deleted `.next`, build, typecheck
and lint with the switch **on** and with it **off**; then rerun every browser check above against live Fuji.

| Pass | Diff read by | Found | Fixed in |
|---|---|---|---|
| 1 | me | the chain id was hard-coded in the endpoint; a dead null check | `5d62e79` |
| 2 | me | nothing | |
| 3 | me, plus the advisor | one unused string; a wrong rollback command in these notes | `aa997db`, notes |
| 4 | a fresh reviewer (no context from me) | the global rate cap let one caller block everyone; `OPTIONS`/`POST` on the API showed the route existed with the switch off; a failed listing read showed "Not listed" | `5bb7895` |
| 5 | a second fresh reviewer | an old transaction result reappeared after list then remove; the country select showed "Any" while still filtering; non-GET methods on the page give 405 with the switch off (left, §6.9) | `1e2c66b` |
| 6 | a third fresh reviewer | **one listing with an absurd due date (anyone can register one) crashed the marketplace page and made the endpoint answer 502 for everyone**; a failed refresh hid the List or Remove control | `4b3ee69` |
| 7 | a fourth fresh reviewer | a failed refresh hid the table but kept the count and the fund panel (low) | `cd6806e` |
| 8 | a fifth fresh reviewer | my pass 6 due-date cap was 1000× too low; no CORS allow-headers; exotic methods with the switch off (left, §6.9); the viem "publish" fallback text (left, §6.17) | `6eb5550` |
| 9 | a sixth fresh reviewer | **nothing** (one optional point: 405 bodies are plain text, not JSON; left) | |
| 10 | a seventh fresh reviewer, told to look hardest at the Funder page, useTx, gating and every string | wording only: "licensed factoring companies find it" stated as fact; "1 days" / "1 open listings"; two notes slightly inaccurate; mock 9 (kept, §6.18) | `2e51e18` |
| 11 | an eighth fresh reviewer (logic and data) | rate sort put unrated rows first; a failing RPC was retried on every request (both low) | `832dd3b` |
| 12 | a ninth, in parallel with 11 on the same code (UI and text) | the table rate vs the fund card's net rate unexplained; a status line before the listing loaded (both low) | `832dd3b` |
| 13 | a tenth (logic and API) | **nothing real** (one cosmetic point: a blank-space amount is read as 0, a blank sector is a 400; no wrong rows) | |
| 14 | an eleventh, in parallel with 13 (UI and text) | only the amount text picked a row (medium); a filtered-out selection came back; the stale note's retry claim | `3fab31a` |
| 15 | a twelfth (logic and API) | **nothing real** | |
| 16 | a thirteenth, in parallel with 15 (UI and text) | my pass 14 fix closed the fund panel on any filter, sort or keystroke (medium); the screen-reader name, the past-due reason and the lead (low) | `3c54654` |
| 17 | a fourteenth (logic and API) | a pick could come back when a removed row was relisted; a refetch could drop the pick unasked; two notices for the exporter or buyer (all low) | `505459f` |
| 18 | a fifteenth, in parallel with 17 (UI and text) | **the status box's Try again / Dismiss submitted the List form (and the Seller register form) again (medium)**; a keystroke dropped the pick; the two notices; the title; no connect prompt for listing (low); the endpoint's 502 during an outage (left, §6.21) | `11d4f6e`, `505459f` |
| 19 | a sixteenth (logic and API) | one low race (two funders on one row within ~15 s), the same as the Funder page today (left, §6.23); nothing else | |
| 20 | a seventeenth, in parallel with 19 (UI and text) | **selecting a row was silent and the panel had no heading (medium, accessibility)**; the count not announced; date sort labels; mock 9 (§6.18) and the race (§6.23) again | `b58c85d` |
| 21 | an eighteenth (logic and API) | **nothing real** (a doc pointer in a comment, fixed) | `493d629` |
| 22 | a nineteenth, in parallel with 21 (UI and text) | the panel silent on the wrong network (the scroll had moved the banner away); smooth scroll under reduced motion; no sample tag in the panel (all low) | `5d6b653` |
| 23 | a twentieth (logic and API) | **nothing real** | |
| 24 | a twenty-first, in parallel with 23 (UI and text) | the listing card silent on the wrong network (low, fixed); three low points in shared code (left, §6.24) | `ba7a817` |
| 25 | a twenty-second (logic and API) | a false "wrong network" while a wallet reconnects, from my own `ba7a817` and `5d6b653` (low) | `7f12318` |
| 26 | a twenty-third, in parallel with 25 (UI and text) | no visible focus on the panel heading; "Click a row" hint; no sample tag on the invoice page (left, §6.25) (all low) | `7f12318` |
| 27 | a twenty-fourth, on the final diff `3c54654..7f12318` only | **nothing real** (one transient, still-true line while a wallet reconnects) | |

**Where the loop stopped.** The rule was "stop after two passes in a row find nothing". That was **not reached**
before the 07:30 hard finish. The clean passes were 9, 13, 15, 21, 23 and 27, but after pass 15 every UI-and-text
reviewer still found something low, mostly about states my own fixes had introduced. No high-severity issue was
found after pass 6, and no medium after pass 20. Pass 27, the last one, reviewed only the final diff and found
nothing real. Every pass was followed by clean builds with the switch on and off, typecheck, lint and the browser
checks against live Fuji (the off build is identical to the tag on every page: 0 differences).

---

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
