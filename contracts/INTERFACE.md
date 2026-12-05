# InvoiceMarket — interface for the frontend

Source: `contracts/src/InvoiceMarket.sol` · full ABI: [`contracts/abi/InvoiceMarket.abi.json`](abi/InvoiceMarket.abi.json)
(regenerate with `forge inspect InvoiceMarket abi --json > abi/InvoiceMarket.abi.json`).

**Network:** Fuji, chain 43113. **Deployed:** `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4` in block **62042630**
(use that as the log-scan start block), verified on Routescan and Builder Hub. Fee recipient: `0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4`.
**⚠ This replaces the first deployment `0x5D67…1284` (block 62041813). Update `MARKET_ADDRESS` and `MARKET_DEPLOY_BLOCK`.**
The ABI is unchanged. Full record: [`DEPLOYMENT.md`](DEPLOYMENT.md).
README §3.1 and `hackathon.json` still need the address (not edited from this folder).
**Token:** the hackathon DEX USDC `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` ("Test USD Coin", symbol USDC,
**6 decimals**, read on-chain 2026-12-03). All amounts are in base units: 1 USDC = `1_000_000`.

## ⚠ Scope update, 3 Dec evening: funder allowlist and seller recourse

Re-sync the ABI (`npm run sync-abi`). Your existing calls keep the same signatures, but how they behave has changed:

1. **`fund(id)` reverts with `FunderNotAllowed()` unless the caller is allowlisted.**
   - Read `isFunderAllowed(address) → bool` and hide or disable the Fund button for wallets that aren't allowlisted. Show a message along the lines of "only licensed funders can fund; demo funders are allowlisted by us".
   - The check order is: status, then `SelfFunding`, then `FunderNotAllowed`, then `PastDue`.
2. **`repay(id)` can now also be called by the seller, but only once the status is `Defaulted`** (recourse). The funder is paid exactly as when the buyer repays.
   - Show a "Repay (recourse)" action to the seller on defaulted receivables.
   - The seller has to approve `faceAmount` first.
3. **`repay` by anyone not authorised now reverts with `NotAuthorizedRepayer()` (`0xde836bb7`), not `NotBuyer()`.** That covers a stranger, the funder, or the seller before a default. `NotBuyer()` is now used only by `confirm`. **Update your error mapping.**
4. **`Repaid`'s indexed address is now named `payer`, not `buyer`.** It's the buyer or, on recourse, the seller. topic0 is unchanged because only the parameter name changed, but decoded args are now `args.payer`.
5. **New:**
   - Owner-only `setFunderAllowed(address funder, bool allowed)`.
   - Event `FunderAllowed(address↑ funder, bool allowed)`.
   - View `isFunderAllowed(address)`.

## ⚠ Pre-deploy changes, 3 Dec night

1. **⚠ BREAKING: `idOfHash` now takes the seller: `idOfHash(address seller, bytes32 invoiceHash) → uint256`** (selector `0xea3a4d5a`; the old `idOfHash(bytes32)` is gone).
   - The duplicate check is per seller. `register` reverts with `DuplicateHash(existingId)` only when **the same seller** registered that hash before.
   - Someone who copies a seller's hash (from the mempool, or by guessing an invoice number) only fills their own slot, so they can't block the seller.
   - **Web:** the seller form's pre-send check must call `idOfHash(connectedAddress, invoiceHash)`. The `DuplicateHash` message can stay as it is, since it now always means "you already registered this invoice".
2. **`FeeRecipientUpdated`'s two addresses are now indexed** (Slither fix). topic0 is unchanged, but the log layout and the ABI changed.
3. **Re-sync the ABI** (`npm run sync-abi`) for both changes.
4. **A copied hash can still sit next to the real receivable**, with the copier as `seller` (`RISKS.md`, front-running row). The buyer must not confirm it. What the web app does, and what it doesn't (final for the hackathon):
   - **Invoice hash:** an invoice number is hashed as `keccak256(abi.encodePacked(seller, UPPER(TRIM(invoiceNo))))`. An uploaded file is hashed as plain SHA-256, with no seller in it. The contract treats both as opaque `bytes32`, and the duplicate check is already per seller, so the salt adds no protection.
   - **Seller form:** before sending, it calls `idOfHash(connectedAddress, invoiceHash)` and shows the existing id if this wallet already registered that hash.
   - **Buyer confirm screen:** above the Confirm button, a warning box shows the receivable's full `seller` address. It asks the buyer to check that this is the business that actually invoiced them, and warns that someone else may have registered the same invoice.
   - **Not built and not planned:** salting file hashes, and recomputing the hash on the confirm screen. The buyer's manual check of the seller address is the only safeguard against confirming a copy.

## Changes from the interface the frontend started from (first build)

Nothing was removed or renamed. The function signatures are exactly as agreed. What's new:

1. **Events carry extra non-indexed data fields.** This changes the event signatures and topic0, so use the ABI below and not a hand-written one.
2. **`getReceivable` returns this exact struct, in this field order** (see the section further down).
3. **New views:** `quote`, `idOfHash`, `nextId`, `feeBps`, `feeRecipient`, `gracePeriod` and `usdc`, plus the constants `BPS`, `MAX_DISCOUNT_BPS` and `MAX_FEE_BPS`.
4. **New admin functions:** `setFeeBps` and `setFeeRecipient`, plus Ownable2Step's `transferOwnership`, `acceptOwnership`, `renounceOwnership`, `owner` and `pendingOwner`.
5. **Behaviour you need to render:**
   - `repay` also works from `Defaulted`. A late payment still reaches the investor, and the status becomes `Repaid`.
   - `markDefaulted` only works from `Funded`.
   - `confirm` and `fund` revert once `dueDate` has passed.
   - Receivables that were never funded and are past due stay `Registered` or `Confirmed` for good. There is no cancel.

## Status enum (uint8)

| value | name | meaning |
|---|---|---|
| 0 | `None` | id doesn't exist |
| 1 | `Registered` | seller registered it, waiting for buyer |
| 2 | `Confirmed` | buyer confirmed the debt, open for funding |
| 3 | `Funded` | investor paid the seller, waiting for repayment |
| 4 | `Repaid` | buyer (or, after a default, the seller) paid; funder and fee recipient paid out |
| 5 | `Defaulted` | funded, `dueDate + gracePeriod` passed without repayment (no funds moved). The buyer can still repay, and so can the seller (recourse) |

## Receivable struct (`getReceivable(id)` return value, in this order)

| # | field | type | notes |
|---|---|---|---|
| 0 | `invoiceHash` | bytes32 | hash of the invoice document, computed off-chain |
| 1 | `seller` | address | `msg.sender` of `register` |
| 2 | `buyer` | address | |
| 3 | `investor` | address | zero until Funded |
| 4 | `faceAmount` | uint256 | what the buyer repays |
| 5 | `fundedAmount` | uint256 | price the investor paid; zero until Funded |
| 6 | `dueDate` | uint64 | unix seconds |
| 7 | `fundedAt` | uint64 | unix seconds; zero until Funded |
| 8 | `discountBps` | uint16 | 1–5000 |
| 9 | `feeBps` | uint16 | fee rate fixed when it was funded; zero until Funded |
| 10 | `status` | uint8 (Status) | |

An unknown id returns a struct of zeros with `status == 0`. It doesn't revert. Ids start at **1**.

## Functions

| function | who | what moves | before calling |
|---|---|---|---|
| `register(bytes32 invoiceHash, address buyer, uint256 faceAmount, uint64 dueDate, uint16 discountBps) returns (uint256 id)` | seller | nothing | read the new id from the `Registered` event (or `nextId()` beforehand) |
| `confirm(uint256 id)` | buyer only | nothing | |
| `fund(uint256 id)` | **allowlisted funders only** (`isFunderAllowed`), never the seller/buyer | `price` USDC: funder → seller | `usdc.approve(market, price)` with `price` from `quote(id)` |
| `repay(uint256 id)` | buyer (Funded or Defaulted); **seller only when Defaulted** (recourse) | `faceAmount` USDC from the caller: `face − fee` → funder, `fee` → feeRecipient | caller does `usdc.approve(market, faceAmount)` |
| `markDefaulted(uint256 id)` | anyone | nothing | only after `dueDate + gracePeriod` |
| `getReceivable(uint256 id) view returns (Receivable)` | | | |
| `quote(uint256 id) view returns (uint256 price, uint256 fee)` | | | before funding: price to approve, plus the fee at the current rate. After funding: the paid price and the fixed fee. Unknown id returns (0, 0) |
| `idOfHash(address seller, bytes32 invoiceHash) view returns (uint256)` | | | 0 means "this seller hasn't registered this hash". Call it with the connected wallet as `seller` for the duplicate check before sending |
| `nextId() view returns (uint256)` | | | ids run from 1 to `nextId − 1`. Iterate over them to list receivables |
| `feeBps()`, `feeRecipient()`, `gracePeriod()`, `usdc()`, `owner()` | | | |
| `isFunderAllowed(address) view returns (bool)` | | | gate the Fund button with this |
| `setFunderAllowed(address funder, bool allowed)` | owner | nothing | admin: adds or removes a funder; a removed funder is still repaid on what it already funded |
| `setFeeBps(uint16)` (≤ 2000), `setFeeRecipient(address)` | owner | nothing | admin only, not needed in the UI |

InvoiceMarket never holds USDC. Approvals go to the market address, and the market moves funds directly between the parties. (The optional PeshinPool vault, below, does hold depositors' USDC; to the market it is just one more funder.)

**⚠ The buyer's confirm screen must show the `seller` address prominently, not only the invoice hash.**
Anyone can copy a pending `register` (same hash, buyer and amount) with themselves as seller. A buyer who
confirms that copy lets an investor's USDC go to the copier. The buyer must check that the seller is the
company they actually owe (see `RISKS.md`, Front-running row).

### Math (for display; all floor division)

```
discount   = faceAmount * discountBps / 10_000
price      = faceAmount - discount            // investor pays, seller receives
yield      = faceAmount - price               // = discount
fee        = yield * feeBps / 10_000          // feeBps fixed at funding time
toInvestor = faceAmount - fee
investor profit = toInvestor - price          // never negative
```

Example: face 1,000 USDC, 300 bps discount, 1000 bps fee → the investor pays 970, the seller gets 970,
the buyer repays 1,000, the investor gets 997 (profit 27), and the fee recipient gets 3.

## Events

`↑` = indexed. topic0 values come from `forge inspect InvoiceMarket events`.

| event | topic0 |
|---|---|
| `Registered(uint256↑ id, address↑ seller, address↑ buyer, bytes32 invoiceHash, uint256 faceAmount, uint64 dueDate, uint16 discountBps)` | `0xed8deb1970e9f92e361c8e1c3e2de94a2a421b0caae85a2a4a711c19f0cb18a2` |
| `Confirmed(uint256↑ id, address↑ buyer)` | `0x6f220d98c15dbd07fdc24781b682ea34f92411fc61b83c761dd927afbe02d3fd` |
| `Funded(uint256↑ id, address↑ investor, uint256 price)` | `0x38c48552690c96ec2872092ac1db6c19fb59f5a8c5b49bbf41ed4886d0ca6926` |
| `Repaid(uint256↑ id, address↑ payer, uint256 toInvestor, uint256 fee)` (payer = buyer, or seller on recourse) | `0x82f3cd1e351c1cf149e065782737f7cd0d51ef52fdb03157f0490fc9d069ab47` |
| `Defaulted(uint256↑ id, address↑ caller)` | `0x724b99e866949401e1553ae6e0da07c7e24b0308581155730cbe34363752bd3f` |
| `FeeBpsUpdated(uint16 oldFeeBps, uint16 newFeeBps)` | `0x8d10f5697a370f640ed5d474159aba3cc86e9bc260a5e9d2db875ad992cb1a1f` |
| `FeeRecipientUpdated(address↑ oldRecipient, address↑ newRecipient)` (both indexed since the Slither fix; topic0 unchanged) | `0xaaebcf1bfa00580e41d966056b48521fa9f202645c86d4ddf28113e617c1b1d3` |
| `FunderAllowed(address↑ funder, bool allowed)` | `0x7044f9ebe549ed63f233c30e4489cd4656ff68afe90ff834e0ce6b85c9d76a2b` |

## Custom errors (for user-facing messages)

| error | selector | when |
|---|---|---|
| `ZeroHash()` | `0xf1ae58d5` | register with `invoiceHash == 0` |
| `DuplicateHash(uint256 existingId)` | `0xc9aaeec2` | the caller already registered this hash (per seller) |
| `ZeroAddress()` | `0xd92e233d` | buyer (or an admin address) is zero |
| `SellerIsBuyer()` | `0x8a392883` | register with buyer == caller |
| `ZeroAmount()` | `0x1f2a2005` | faceAmount == 0 |
| `AmountTooLarge()` | `0x06250401` | faceAmount > 2^128 − 1 |
| `InvalidDiscount()` | `0x997ea360` | discountBps is 0 or above 5000 |
| `InvalidDueDate()` | `0xa1ff8dcd` | dueDate isn't in the future |
| `InvalidStatus(uint8 current)` | `0x774f7f12` | wrong state for this action (also unknown id → `current = 0`) |
| `NotBuyer()` | `0x472e017e` | confirm called by someone other than the buyer |
| `NotAuthorizedRepayer()` | `0xde836bb7` | repay by anyone but the buyer, or by the seller before a default |
| `FunderNotAllowed()` | `0x313a3a27` | fund by an address that isn't allowlisted |
| `SelfFunding()` | `0x3e257723` | seller or buyer tried to fund |
| `PastDue()` | `0xef749b47` | confirm/fund at or after dueDate |
| `GracePeriodNotOver()` | `0xd15f73b5` | markDefaulted too early |
| `FeeTooHigh()` | `0xcd4e6167` | admin: fee above 2000 bps |
| `ReentrancyGuardReentrantCall()` | `0x3ee5aeb5` | reentrancy blocked |
| `SafeERC20FailedOperation(address)` | `0x5274afe7` | token transfer returned false |
| `ERC20InsufficientAllowance` / `ERC20InsufficientBalance` | from the token | approve the amount first, or the wallet holds too little USDC |
| `OwnableUnauthorizedAccount(address)` | `0x118cdaa7` | admin call by a non-owner |

## Deploy parameters (defaults in `script/Deploy.s.sol`)

`FEE_BPS = 1000` (10% of yield) · `GRACE_PERIOD = 600` s (demo-friendly: a receivable due in a few minutes
can be marked defaulted ~10 minutes later) · `OWNER` and `FEE_RECIPIENT` default to the deployer ·
`FUNDERS` (comma-separated addresses) are allowlisted in the same run when the deployer is the owner.

Run from `contracts/`. Forge reads `contracts/.env` (not the repo-root `.env`), and the script takes
`PRIVATE_KEY` from there, so the key never goes on the command line. `--rpc-url fuji` is the public Fuji RPC
set in `foundry.toml`.

```powershell
forge script script/Deploy.s.sol --rpc-url fuji
```
(that line is a dry run; add `--broadcast` only with the team's explicit OK)

---

# PeshinPool: interface for the frontend (`pool` branch only)

**Deployed on Fuji:** `POOL_ADDRESS = 0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599`, deploy block
**`POOL_DEPLOY_BLOCK = 62051100`** (2026-12-04 00:08:11 UTC; use it as the log-scan start block). Verified on
Routescan and Builder Hub; settings below read back on-chain. Underwriter `0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A`
(since 2026-12-04 07:44 UTC; it replaced `0x1b22…D5aE`, so expect one `UnderwriterUpdated` event after the deploy one);
allowlisted depositor: the demo funder `0x96657F3f194fA62894744cE9eAE166bDC0E8777a`. It is allowlisted as a funder on
the live market `0x2526…D8c4`. Full record: [`DEPLOYMENT.md`](DEPLOYMENT.md) → PeshinPool.
**The `pool` branch is not merged into main yet**; build against it only once it is.

Source: `contracts/src/PeshinPool.sol` · full ABI: [`contracts/abi/PeshinPool.abi.json`](abi/PeshinPool.abi.json)
(regenerate with `forge inspect PeshinPool abi --json > abi/PeshinPool.abi.json`). It is a standard
OpenZeppelin ERC-4626 vault, so any ERC-4626 or ERC-20 tooling works on it.

**What it is:** a vault over the same USDC as the market. Allowlisted depositors deposit USDC and get shares;
an underwriter account funds buyer-confirmed receivables from the pool's idle cash. On the market the pool is
just another allowlisted funder: `getReceivable(id).investor == POOL_ADDRESS` for receivables it funded, and
the buyer repays exactly as before (the repayment goes to the pool).

**Units.** Assets are USDC base units (6 decimals). **Shares have 12 decimals** (`decimals()` = 12, because of
the inflation-attack offset): 1 USDC deposited into a fresh pool gives `1e12` shares, displayed as 1.0 share.
Value of one share in USDC base units: `convertToAssets(1e12)`.

## Settings (constructor immutables)

| getter | value | meaning |
|---|---|---|
| `market()` | live InvoiceMarket | the market it funds on |
| `asset()` | `0x4B0a…562a` | USDC |
| `maxInvoiceBps()` | 2000 | one receivable's price ≤ 20% of NAV |
| `maxBuyerBps()` | 3000 | all `Funded` cost of one buyer, including the new one, ≤ 30% of NAV |
| `maxTenor()` | 10368000 (120 days) | the due date must be at most this far from now |
| `MAX_ACTIVE()` | 20 | receivables tracked at once |
| `marketGracePeriod()` | 600 | copied from the market |

## Reads

| function | returns |
|---|---|
| `totalAssets()` | NAV: idle USDC + cost of receivables still `Funded` and not past `dueDate + gracePeriod` |
| `idleAssets()` | USDC the pool holds (withdrawable / fundable now) |
| `activeInvoices()` | `uint256[]` receivable ids the pool tracks (funded by it, not yet pruned) |
| `invoiceValue(id)` | what that receivable adds to NAV now: its cost, or 0 if repaid, defaulted or past grace |
| `buyerExposure(buyer)` | cost of the pool's still-`Funded` receivables with that buyer |
| `isDepositor(account)` | allowlisted depositor? (mock KYC) |
| `underwriter()` | the account that can call `fundInvoice` |
| `balanceOf(account)`, `totalSupply()` | shares (12 decimals) |
| `convertToAssets(shares)`, `previewRedeem(shares)` | USDC value of shares |
| `maxDeposit(account)` | 0 if not allowlisted, otherwise unlimited |
| `maxWithdraw(account)`, `maxRedeem(account)` | capped at idle cash |

Also in the ABI, unchanged from OpenZeppelin: the rest of ERC-20 (`name` = "Peshin Pool USDC", `symbol` = pshUSDC,
`allowance`, `approve`, `transferFrom`, events `Transfer` and `Approval`), the rest of ERC-4626 (`maxMint`,
`previewDeposit`, `previewWithdraw`, `convertToShares`), Ownable2Step (`owner`, `pendingOwner`, `transferOwnership`,
`acceptOwnership`, `renounceOwnership`, events `OwnershipTransferStarted` and `OwnershipTransferred`), the constant
`BPS` = 10000, and the standard `ERC20…`, `OwnableInvalidOwner` and `SafeERC20FailedOperation` errors. Checked against
the ABI of the deployed (verified) source on 2026-12-04.

**Show a receivable's pool value** with `invoiceValue(id)`, and the share price with `convertToAssets(1e12)`.
NAV does not accrue: it moves at repayment (up by the yield) and at `dueDate + gracePeriod` if unpaid (down by
the cost). See RISKS.md → PeshinPool for the two limitations to state in the UI.

## Writes

| function | who | before calling |
|---|---|---|
| `deposit(assets, receiver)` | allowlisted depositor (caller and receiver both) | `USDC.approve(POOL, assets)` |
| `mint(shares, receiver)` | same | approve `previewMint(shares)` |
| `withdraw(assets, receiver, owner)` | share owner (or approved spender) | `assets ≤ maxWithdraw(owner)` |
| `redeem(shares, receiver, owner)` | share owner (or approved spender) | `shares ≤ maxRedeem(owner)` |
| `transfer(to, shares)` | holder | `to` must be allowlisted |
| `fundInvoice(id)` | underwriter only | receivable `Confirmed`, within the caps; no approval needed (the pool approves the market itself) |
| `prune()` | anyone | removes repaid/defaulted ids from `activeInvoices()`; NAV unchanged |
| `setUnderwriter(a)`, `setDepositorAllowed(a, bool)` | owner | |

## Events

| event | when |
|---|---|
| `Deposit(sender, owner, assets, shares)` | ERC-4626 standard |
| `Withdraw(sender, receiver, owner, assets, shares)` | ERC-4626 standard |
| `InvoiceFunded(uint256 indexed id, address indexed buyer, uint256 price, uint256 navBefore)` | the pool funded a receivable (the market also emits `Funded` with `investor` = pool) |
| `InvoiceRemoved(uint256 indexed id, uint8 status)` | pruned; status 4 = Repaid, 5 = Defaulted |
| `DepositorAllowed(address indexed account, bool allowed)` | allowlist change |
| `UnderwriterUpdated(address indexed oldUnderwriter, address indexed newUnderwriter)` | also emitted once at deploy |

## Errors

| error | selector | meaning |
|---|---|---|
| `ERC4626ExceededMaxDeposit(address,uint256,uint256)` | `0x79012fb2` | receiver not an allowlisted depositor |
| `ERC4626ExceededMaxMint(address,uint256,uint256)` | `0x284ff667` | same, for `mint` |
| `DepositorNotAllowed(address)` | `0x269ec892` | caller of a deposit, or share-transfer recipient, not allowlisted |
| `ERC4626ExceededMaxWithdraw(address,uint256,uint256)` | `0xfe9cceec` | more than idle cash (or the owner's balance) |
| `ERC4626ExceededMaxRedeem(address,uint256,uint256)` | `0xb94abeec` | same, in shares |
| `NotUnderwriter()` | `0xb7ae6378` | `fundInvoice` by anyone but the underwriter |
| `NotConfirmed(uint8 status)` | `0x8eb694c8` | receivable isn't `Confirmed` (unknown, not yet confirmed, or already funded) |
| `TenorTooLong(uint64 dueDate, uint256 latestAllowed)` | `0xdc2c48b3` | due more than 120 days out |
| `InvoiceCapExceeded(uint256 price, uint256 cap)` | `0x92f77819` | price above 20% of NAV |
| `BuyerCapExceeded(uint256 exposureAfter, uint256 cap)` | `0x9965c0ea` | buyer exposure would pass 30% of NAV |
| `InsufficientIdle(uint256 price, uint256 idle)` | `0xc8564bd3` | not enough idle cash |
| `TooManyActive()` | `0xb7fa45ff` | 20 receivables already funded and unpaid |
| `FunderNotAllowed()` | from the market | the pool has been removed as a market funder |
| `ZeroAddress()`, `InvalidCap()`, `OwnableUnauthorizedAccount(address)`, `ReentrancyGuardReentrantCall()` | | admin / constructor / reentrancy |

## Deploy and demo scripts

- `script/DeployPool.s.sol`: deploys the pool (owner = deployer = the market owner), then sends the one owner
  transaction on the live market, `setFunderAllowed(pool, true)`, then allowlists `POOL_DEPOSITORS`.
- `script/PoolDemoFlow.s.sol`: demo funder deposits 500 USDC, seller registers a 20 USDC invoice (4% of NAV),
  buyer confirms, the underwriter funds it from the pool, buyer repays. Logs NAV and the share price before and
  after. The live runs on Fuji (demo and default-then-recourse) are recorded in DEPLOYMENT.md.

# ListingRegistry: interface for the frontend (`marketplace` branch)

**Deployed on Fuji:** `REGISTRY_ADDRESS = 0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE`, deploy block
**`REGISTRY_DEPLOY_BLOCK = 62116056`** (2026-12-05 00:29:13 UTC; log-scan start). Verified on Routescan and Builder Hub.
Constructor argument (named `market_` in the ABI): the live market `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4`. No owner,
no admin functions.
Full record and the six sample listings (ids 22–27): [`DEPLOYMENT.md`](DEPLOYMENT.md) → ListingRegistry.
**The `marketplace` branch is not merged into main yet.**

Source: `contracts/src/ListingRegistry.sol` · full ABI: [`contracts/abi/ListingRegistry.abi.json`](abi/ListingRegistry.abi.json)
(regenerate with `forge inspect ListingRegistry abi --json > abi/ListingRegistry.abi.json`).

**What it is:** a discovery flag. The seller or the buyer of a receivable can list it with two self-declared,
unverified labels. It holds and moves no funds, the market never reads it, it does not restrict who can fund
(it adds no condition to funding: whether a confirmed receivable can be funded, and by whom, is decided by
InvoiceMarket alone, listed or not), and it hides nothing: every receivable
is public on-chain whether or not it is listed.

## Labels

- `buyerCountry` (`bytes2`): two uppercase ASCII letters, `A`–`Z` each (meant as ISO 3166-1 alpha-2; the contract
  checks only the character range, so `"ZZ"` passes). In viem: `toHex("DE", { size: 2 })` → `0x4445`; decode with
  `hexToString(x)`.
- `sector` (`uint16`), 1 to 9: 1 textiles and apparel, 2 automotive and parts, 3 machinery, 4 furniture,
  5 food and agriculture, 6 chemicals and plastics, 7 steel and metals, 8 electronics, 9 other.
  `MIN_SECTOR() = 1`, `MAX_SECTOR() = 9`.

## Reads

| Function | Returns |
|---|---|
| `getListing(uint256 id)` | `(bool listed, bytes2 buyerCountry, uint16 sector, address publishedBy, uint64 publishedAt)`; all zero when not listed (no revert, also for unknown ids) |
| `market()` | the InvoiceMarket address |
| `MIN_SECTOR()`, `MAX_SECTOR()` | 1, 9 |

**A listing is not removed when the receivable is funded, repaid or defaulted, and the registry never looks at due
dates.** To show open listings, filter on `market.getReceivable(id).status` being Registered (1) or Confirmed (2)
**and** `dueDate` in the future: a receivable past its due date can never be confirmed or funded, yet it can stay
listed and can even be listed. Only Confirmed receivables can be funded. **A Registered listing is not confirmed by
the buyer:** anyone can register a receivable on the market naming any buyer and list it as its seller, so show
Registered listings as waiting for the buyer's confirmation. (The web app on main does both, in `web/src/lib/listings.ts`; that file is not on this branch.)

## Writes

| Function | Who | Reverts with |
|---|---|---|
| `publish(uint256 id, bytes2 buyerCountry, uint16 sector)` | the receivable's seller or buyer | `UnknownReceivable(id)` (status None), `NotSellerOrBuyer()`, `NotListable(status)` (not Registered/Confirmed), `InvalidCountry(bytes2)`, `InvalidSector(uint16)`, `AlreadyListed(id)` |
| `unpublish(uint256 id)` | the receivable's seller or buyer, whoever published; any status | `NotListed(id)`, `NotSellerOrBuyer()` |

Checks run in the order listed. **One listing per receivable:** `publish` reverts with `AlreadyListed` while a listing
exists, whoever made it. To change the labels: `unpublish`, then `publish`. Either party can unpublish the other's listing.

## Events

| Event | When |
|---|---|
| `Published(uint256 indexed id, address indexed publishedBy, bytes2 buyerCountry, uint16 sector)` | `publish` |
| `Unpublished(uint256 indexed id, address indexed by)` | `unpublish` |

To list everything currently listed: scan `Published`/`Unpublished` from block 62116056 (or read `getListing(id)`
for ids `1 … market.nextId() − 1`), then filter on status as above.

## Errors

| Error | Meaning |
|---|---|
| `ZeroAddress()`, `NotAContract(address)` | constructor only |
| `UnknownReceivable(uint256 id)` | no receivable with that id |
| `NotSellerOrBuyer()` | caller is neither the receivable's seller nor its buyer |
| `NotListable(uint8 status)` | receivable is Funded, Repaid or Defaulted |
| `InvalidCountry(bytes2)` | not two uppercase ASCII letters |
| `InvalidSector(uint16)` | outside 1–9 |
| `AlreadyListed(uint256 id)` | a listing exists; unpublish first |
| `NotListed(uint256 id)` | nothing to unpublish |

## Deploy script

`script/DeployRegistry.s.sol`: deploys the registry and seeds the six sample listings (register, confirm, publish).
It was run once. Running it again with the same `PRIVATE_KEY` stops in forge's simulation (the first `register` reverts
with `DuplicateHash`, because the invoice numbers are fixed), so nothing is sent; with a different key it would deploy
a second registry and register six more samples.
