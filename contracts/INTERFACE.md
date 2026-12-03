# InvoiceMarket — interface for the frontend

Source: `contracts/src/InvoiceMarket.sol` · full ABI: [`contracts/abi/InvoiceMarket.abi.json`](abi/InvoiceMarket.abi.json)
(regenerate with `forge inspect InvoiceMarket abi --json > abi/InvoiceMarket.abi.json`).

**Network:** Fuji, chain 43113. **Not deployed yet**: the address will be added here, to README §3.1, and
to `hackathon.json`, after the team approves the deploy.
**Token:** the hackathon DEX USDC `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` ("Test USD Coin", symbol USDC,
**6 decimals**, read on-chain 2026-12-03). All amounts are in base units: 1 USDC = `1_000_000`.

## ⚠ Changes from the interface the frontend started from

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
| 4 | `Repaid` | buyer paid; investor and fee recipient paid out |
| 5 | `Defaulted` | funded, `dueDate + gracePeriod` passed without repayment (no funds moved) |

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
| `fund(uint256 id)` | anyone except seller/buyer | `price` USDC: investor → seller | `usdc.approve(market, price)` with `price` from `quote(id)` |
| `repay(uint256 id)` | buyer only | `faceAmount` USDC from buyer: `face − fee` → investor, `fee` → feeRecipient | `usdc.approve(market, faceAmount)` |
| `markDefaulted(uint256 id)` | anyone | nothing | only after `dueDate + gracePeriod` |
| `getReceivable(uint256 id) view returns (Receivable)` | | | |
| `quote(uint256 id) view returns (uint256 price, uint256 fee)` | | | before funding: price to approve, plus the fee at the current rate. After funding: the paid price and the fixed fee. Unknown id returns (0, 0) |
| `idOfHash(bytes32) view returns (uint256)` | | | 0 means "not registered yet". Use it for a duplicate check in the UI before sending |
| `nextId() view returns (uint256)` | | | ids run from 1 to `nextId − 1`. Iterate over them to list receivables |
| `feeBps()`, `feeRecipient()`, `gracePeriod()`, `usdc()`, `owner()` | | | |
| `setFeeBps(uint16)` (≤ 2000), `setFeeRecipient(address)` | owner | nothing | admin only, not needed in the UI |

The contract never holds USDC. Approvals go to the market address, and the market moves funds directly between the parties.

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
| `Repaid(uint256↑ id, address↑ buyer, uint256 toInvestor, uint256 fee)` | `0x82f3cd1e351c1cf149e065782737f7cd0d51ef52fdb03157f0490fc9d069ab47` |
| `Defaulted(uint256↑ id, address↑ caller)` | `0x724b99e866949401e1553ae6e0da07c7e24b0308581155730cbe34363752bd3f` |
| `FeeBpsUpdated(uint16 oldFeeBps, uint16 newFeeBps)` | `0x8d10f5697a370f640ed5d474159aba3cc86e9bc260a5e9d2db875ad992cb1a1f` |
| `FeeRecipientUpdated(address oldRecipient, address newRecipient)` | `0xaaebcf1bfa00580e41d966056b48521fa9f202645c86d4ddf28113e617c1b1d3` |

## Custom errors (for user-facing messages)

| error | selector | when |
|---|---|---|
| `ZeroHash()` | `0xf1ae58d5` | register with `invoiceHash == 0` |
| `DuplicateHash(uint256 existingId)` | `0xc9aaeec2` | hash already registered |
| `ZeroAddress()` | `0xd92e233d` | buyer (or an admin address) is zero |
| `SellerIsBuyer()` | `0x8a392883` | register with buyer == caller |
| `ZeroAmount()` | `0x1f2a2005` | faceAmount == 0 |
| `AmountTooLarge()` | `0x06250401` | faceAmount > 2^128 − 1 |
| `InvalidDiscount()` | `0x997ea360` | discountBps is 0 or above 5000 |
| `InvalidDueDate()` | `0xa1ff8dcd` | dueDate isn't in the future |
| `InvalidStatus(uint8 current)` | `0x774f7f12` | wrong state for this action (also unknown id → `current = 0`) |
| `NotBuyer()` | `0x472e017e` | confirm/repay called by someone other than the buyer |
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
can be marked defaulted ~10 minutes later) · `OWNER` and `FEE_RECIPIENT` default to the deployer.

Run from `contracts/`. Forge reads `contracts/.env` (not the repo-root `.env`), and the script takes
`PRIVATE_KEY` from there, so the key never goes on the command line. `--rpc-url fuji` is the public Fuji RPC
set in `foundry.toml`.

```powershell
forge script script/Deploy.s.sol --rpc-url fuji
```
(that line is a dry run; add `--broadcast` only with the team's explicit OK)
