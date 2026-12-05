# InvoiceMarket on Fuji: deployment record

(The optional PeshinPool vault, deployed 2026-12-04 on the `pool` branch, and the ListingRegistry marketplace
contract, deployed 2026-12-05 on the `marketplace` branch, are recorded at the end of this file.)

## Current deployment

| | |
|---|---|
| **Network** | Avalanche Fuji C-Chain, chain id 43113 |
| **InvoiceMarket** | `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4` |
| **Deploy tx** | `0x37292e8a0cb55a8ae1e8c3a870dacce3d305e8c2514bec15aa01a004439b6eb2` |
| **Deploy block** | 62042630 (2026-12-03 20:16:20 UTC); use this as the start block for log scans |
| **Funder allowlist tx** | `0xf1d4fd5968971a3b608ee0ef8f7176b92635760cc06585becc696ac5ee25dd11` (block 62042633) |
| **Source commit** | `c4a746d`. `contracts/src/` is unchanged since `5811dbf`, so the code is the same as the superseded deployment below. Only the constructor arguments differ |
| **Compiler** | solc 0.8.28, optimizer on (200 runs), EVM version `cancun` |
| **Verified** | Builder Hub verifier: "Pass - Verified". Routescan: "Pass - Verified", with the constructor arguments below confirmed through its API. Both on 2026-12-03 |
| **Gas** | 1,432,686 (deploy) + 47,910 (allowlist), at 160 wei/gas: 236,895,360 wei in total (about 2.4e-10 AVAX) |

**Explorer links**
- Contract (Snowtrace testnet, run by Routescan): https://testnet.snowtrace.io/address/0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4
- Contract (Avalanche Builder Hub explorer): https://build.avax.network/explorer/fuji/c-chain/address/0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4
- Deploy tx: https://testnet.snowtrace.io/tx/0x37292e8a0cb55a8ae1e8c3a870dacce3d305e8c2514bec15aa01a004439b6eb2
- Allowlist tx: https://testnet.snowtrace.io/tx/0xf1d4fd5968971a3b608ee0ef8f7176b92635760cc06585becc696ac5ee25dd11

### Constructor arguments and settings (read back on-chain after deploy)

| parameter | value |
|---|---|
| `usdc` | `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` (hackathon DEX USDC, 6 decimals, symbol USDC) |
| `owner` | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` (the deployer) |
| `feeRecipient` | `0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4` (separate fee wallet; no other role) |
| `feeBps` | 1000 (10% of the funder's yield) |
| `gracePeriod` | 600 seconds (immutable). **Demo value:** it lets a receivable that is due in a few minutes be marked defaulted about 10 minutes later, on stage. A real deployment would use days (e.g. 7–30 days, in line with commercial payment terms). Since it can't be changed, that means a new deployment |
| allowlisted funders | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` (demo funder), and since 2026-12-04 the PeshinPool vault `0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599` (see the end of this file) |

ABI-encoded constructor args (for re-verification):
`0x0000000000000000000000004b0a3494dfe605bedd545c5c16e6282ad79e562a00000000000000000000000013c9c7c401b226b02b47357ea9c8ce0b75aec62900000000000000000000000011fa9daa5832ac80ac2c32cd403968f533a054a400000000000000000000000000000000000000000000000000000000000003e80000000000000000000000000000000000000000000000000000000000000258`

### Demo accounts (Fuji test keys only)

| role | address |
|---|---|
| Deployer, owner **and** demo seller | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` |
| Fee recipient | `0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4` |
| Demo buyer | `0xa2A3bB4fbD9B36C984b6EEB10D4ee0706A9Ab2fE` |
| Demo funder (allowlisted) | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` |

The demo seller is also the owner. That is a demo shortcut; in production the owner would be a multisig.
The keys live only in `contracts/.env`, which is gitignored and was never committed. The deployer, demo buyer and demo funder keys were
never printed. The pool underwriter key was printed once, by accident, in a local working session (see PeshinPool →
accounts below).

### How it was deployed and verified

Run from `contracts/` with `PRIVATE_KEY` and `FUNDERS` in `contracts/.env`:

```powershell
$env:FEE_RECIPIENT = "0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4"
```
```powershell
forge script script/Deploy.s.sol --rpc-url fuji --broadcast --slow
```

Forge's record of the broadcast is in `broadcast/Deploy.s.sol/43113/run-latest.json`.

Verification commands. The Builder Hub settings come from the Avalanche docs at
build.avax.network/docs/tooling/contract-verification; the Routescan endpoint is its Etherscan-compatible API.

```powershell
forge verify-contract --chain-id 43113 --verifier custom --verifier-url https://build.avax.network/api/verify/43113/api --verifier-api-key builder-hub --constructor-args <ARGS> 0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4 src/InvoiceMarket.sol:InvoiceMarket
```
```powershell
forge verify-contract --chain-id 43113 --verifier etherscan --verifier-url https://api.routescan.io/v2/network/testnet/evm/43113/etherscan --etherscan-api-key verifyContract --constructor-args <ARGS> --skip-is-verified-check 0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4 src/InvoiceMarket.sol:InvoiceMarket
```

`--skip-is-verified-check` is needed on Routescan. Without it, Routescan matched this contract to the identical bytecode
of the superseded deployment and showed **that** deployment's constructor arguments, with the old fee recipient. Forcing
the submission stored the correct ones.

### Demo transactions

One full lifecycle was run on 2026-12-03, between 20:20:10 and 20:20:22 UTC (blocks 62042767–62042778), with
`script/DemoFlow.s.sol` and the demo keys above. All six transactions succeeded (status 1).

- **Receivable id:** 1
- **Invoice number:** `DEMO-1796329201`
- **Invoice hash:** `0xd80db5e1a45f789c65ba109a55781841302c0f0eeeeb6f415998019c139dc50f` = `keccak256(abi.encodePacked(seller, "DEMO-1796329201"))`, the web app's invoice-number scheme
- **Terms:** face 100 USDC, discount 300 bps (price 97 USDC), due 1796415601 (24 h after registering)

| step | signer | block | tx |
|---|---|---|---|
| register | seller | 62042767 | [`0x2c8d8821…74cfd2d0`](https://testnet.snowtrace.io/tx/0x2c8d882197f2e186a3b553dc36cafbcb5cae7feb0fa03d7493a5719674cfd2d0) |
| confirm | buyer | 62042770 | [`0x39240bb4…e729e366`](https://testnet.snowtrace.io/tx/0x39240bb4d93c5551949e1a4b53d6ad6fbc239d5e94644f37c5146b1de729e366) |
| approve 97 USDC | funder | 62042771 | [`0x1f19163d…cb214219`](https://testnet.snowtrace.io/tx/0x1f19163d78d28c4cecae74bbd2c20cc963c0f3444717238c62b4a625cb214219) |
| fund | funder | 62042774 | [`0xf1b93d2d…92c28a85`](https://testnet.snowtrace.io/tx/0xf1b93d2d7a3586b113ed14f3017c8a5f71fdd8ce4a1bcbae4414988b92c28a85) |
| approve 100 USDC | buyer | 62042776 | [`0xfe906e27…0eea31a7`](https://testnet.snowtrace.io/tx/0xfe906e275c02723521f4974a27ce847678e11bf4c0d9114da2f6c0d00eea31a7) |
| repay | buyer | 62042778 | [`0x1f9b9fde…7db41e4`](https://testnet.snowtrace.io/tx/0x1f9b9fde0edb39c759931b8bbf3cbff1b64ebb4e6e5c778e71aeebe017db41e4) |

Full hashes:
- register: `0x2c8d882197f2e186a3b553dc36cafbcb5cae7feb0fa03d7493a5719674cfd2d0`
- confirm: `0x39240bb4d93c5551949e1a4b53d6ad6fbc239d5e94644f37c5146b1de729e366`
- approve 97 USDC: `0x1f19163d78d28c4cecae74bbd2c20cc963c0f3444717238c62b4a625cb214219`
- fund: `0xf1b93d2d7a3586b113ed14f3017c8a5f71fdd8ce4a1bcbae4414988b92c28a85`
- approve 100 USDC: `0xfe906e275c02723521f4974a27ce847678e11bf4c0d9114da2f6c0d00eea31a7`
- repay: `0x1f9b9fde0edb39c759931b8bbf3cbff1b64ebb4e6e5c778e71aeebe017db41e4`

**Checked on-chain afterwards:**
- `getReceivable(1)`: status `Repaid` (4), investor = demo funder, fundedAmount = 97 USDC, feeBps = 1000.
- `idOfHash(seller, hash)` = 1.
- **USDC movements** (balances before → after):

  | account | before | after | change |
  |---|---|---|---|
  | Seller | 1,097.3 | 1,194.3 | +97 (funding) |
  | Buyer | 900 | 800 | −100 |
  | Funder | 1,002.7 | 1,005.4 | −97, +99.7 |
  | **Fee recipient** | 0 | **0.3** | +0.3 (fee, to the separate wallet) |

- The `repay` tx emitted `Repaid` plus two USDC `Transfer`s (99.7 to the funder, 0.3 to the fee recipient).
- The market holds 0 USDC, and every allowance to the market is back at 0.

Forge's record of this run is in `broadcast/DemoFlow.s.sol/43113/run-latest.json`. To run another lifecycle
(each run uses a new, timestamped invoice number):

```powershell
$env:MARKET_ADDRESS = "0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4"
```
```powershell
forge script script/DemoFlow.s.sol --rpc-url fuji --broadcast --slow
```

---

## Superseded: first deployment, `0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284`

Same source, but the fee recipient was the deployer. It was replaced at the team's request so that fees go to
a separate wallet. It is still live and verified on Fuji, but the app no longer points at it. Its broadcast
records are in git history at commits `500e990` (deploy) and `3602115` (demo).

| | |
|---|---|
| Deploy tx | `0xe61a60799609b83112dc206ba4696e59e5c53d431d8cc08f62799545b9d1971c`, block 62041813 (19:52:38 UTC) |
| Allowlist tx | `0xa765bf6a82a4f1e5d87df5ea85d8bbee6db09b3bc6f1ee1422e7acd6133e45af`, block 62041815 |
| Settings | owner = fee recipient = `0x13C9…C629`, fee 1000 bps, grace 600 s, funder `0x9665…777a` |
| Verified | Builder Hub and Routescan |

**Demo lifecycle on it** (receivable #1, invoice `DEMO-1796327747`, face 100 USDC, discount 300 bps),
blocks 62041931–62041943, all status 1:

| step | signer | tx |
|---|---|---|
| register | seller | `0x4e8038b884f6cc95c107f995565f38c157a3f85cff2531ac6884e10db3112fa1` |
| confirm | buyer | `0x64b8e482624d5e803361885202264181adec17c8138d3314afcf6e9097cba0cf` |
| approve 97 USDC | funder | `0xddce6ccbbcb162b6a76bf1bec36f1473bdeb866f1690da74e4253ce825065c79` |
| fund | funder | `0x5ca9b29f33ceb39483c33b801bafd3fca1cede823d0bb007c94c251439bf4bbb` |
| approve 100 USDC | buyer | `0x05432c4a2b42717a0bdfa8d1e01bfb95816b461d54c94f364ec3d89e3a1aed6c` |
| repay | buyer | `0x130f10a96dd704a85a972e1a6fdf0c877507978075fe9c98f05b4df4bb0d8297` |

**Result:** the receivable ended `Repaid`. The seller (also the fee recipient) received 97 + 0.3, the buyer paid 100, and the funder got back 99.7.

---

## PeshinPool (optional ERC-4626 vault, `pool` branch)

| | |
|---|---|
| **PeshinPool** | `0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599` |
| **Deploy tx** | `0x50b9af216802e0bf8e1e43d09e0948763c2a319eba30115f06a642b8a8151593`, block **62051100** (2026-12-04 00:08:11 UTC); use this block as the log-scan start |
| **Market allowlist tx** | `InvoiceMarket.setFunderAllowed(pool, true)`: `0xb88dbf9976260667e10b3d8173204927b0678ac35e64bcd80172986598b67d0f`, block 62051102. The only owner transaction on the market for the pool |
| **Depositor allowlist tx** | `PeshinPool.setDepositorAllowed(demo funder, true)`: `0xffdc3dd3253b9cfc6531db461db77a22a6d5e382e736540513f5a73190e4028c`, block 62051105 |
| **Source commit** | `7727ae1` on the `pool` branch (`src/PeshinPool.sol`; `src/InvoiceMarket.sol` unchanged) |
| **Compiler** | solc 0.8.28, optimizer on (200 runs), EVM version `cancun` |
| **Verified** | Builder Hub verifier: "Pass - Verified". Routescan: "Pass - Verified". Both on 2026-12-04 |
| **Sent with** | `forge script script/DeployPool.s.sol --rpc-url fuji --broadcast --slow`, after a dry run that showed exactly these three transactions; record in `broadcast/DeployPool.s.sol/43113/run-latest.json` |

**Explorer links**
- Pool (Snowtrace testnet): https://testnet.snowtrace.io/address/0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599
- Pool (Builder Hub explorer): https://build.avax.network/explorer/fuji/c-chain/address/0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599
- Deploy tx: https://testnet.snowtrace.io/tx/0x50b9af216802e0bf8e1e43d09e0948763c2a319eba30115f06a642b8a8151593
- Market allowlist tx: https://testnet.snowtrace.io/tx/0xb88dbf9976260667e10b3d8173204927b0678ac35e64bcd80172986598b67d0f
- Depositor allowlist tx: https://testnet.snowtrace.io/tx/0xffdc3dd3253b9cfc6531db461db77a22a6d5e382e736540513f5a73190e4028c

### Constructor arguments and settings (read back on-chain after deploy)

| getter | value |
|---|---|
| `market()` | `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4` (the live InvoiceMarket) |
| `asset()` | `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` (USDC, taken from the market) |
| `owner()` | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` (deployer = market owner); `pendingOwner()` = 0 |
| `underwriter()` | `0x1b22c59F35174396c16AEdFbFc180cf579d3D5aE` at deploy; **since 2026-12-04 07:44:33 UTC `0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A`** (see "Underwriter rotation" below) |
| `maxInvoiceBps()` / `maxBuyerBps()` | 2000 / 3000 |
| `maxTenor()` | 10368000 s (120 days) |
| `marketGracePeriod()` | 600 s (copied from the market; demo value) |
| `MAX_ACTIVE()` | 20 |
| `name()` / `symbol()` / `decimals()` | "Peshin Pool USDC" / pshUSDC / 12 |
| `isDepositor(demo funder)` | true |
| `InvoiceMarket.isFunderAllowed(pool)` | true |

ABI-encoded constructor args:
`0x0000000000000000000000002526ce29a3f98373b2ee121ae1a899c9f140d8c400000000000000000000000013c9c7c401b226b02b47357ea9c8ce0b75aec6290000000000000000000000001b22c59f35174396c16aedfbfc180cf579d3d5ae00000000000000000000000000000000000000000000000000000000000007d00000000000000000000000000000000000000000000000000000000000000bb800000000000000000000000000000000000000000000000000000000009e3400`

Verification commands: as for the market above, with `src/PeshinPool.sol:PeshinPool`, the pool address and these args.

### Pool accounts (Fuji test keys only)

| role | address |
|---|---|
| Pool owner (also market owner and demo seller) | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` |
| Underwriter (`fundInvoice`) | `0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A` (current, since the rotation below) |
| Former underwriter (retired, no role) | `0x1b22c59F35174396c16AEdFbFc180cf579d3D5aE`: signed the runs below |
| Allowlisted depositor (the demo funder) | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` |
| Demo buyer | `0xa2A3bB4fbD9B36C984b6EEB10D4ee0706A9Ab2fE` |

**Underwriter key exposure.** `POOL_UNDERWRITER_KEY` in `contracts/.env` had a space after `=`. When the file was
loaded with the shell's `source`, the shell tried to run the value as a command and printed it in its error message,
in a local working session on 2026-12-04 (about 00:06 UTC). It was not committed. It is a Fuji-only key holding about
0.05 test AVAX, and its only power was `fundInvoice`, which the caps do not bound (RISKS.md, Concentration row). **It was retired the same morning** with one
owner transaction (below); since then it has no role in the pool, and its line in `contracts/.env` is deleted.

### Underwriter rotation (2026-12-04)

| | |
|---|---|
| Call | `PeshinPool.setUnderwriter(0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A)`, from the owner `0x13C9…C629` |
| Tx | `0xde83ef6cd3ba53ad2b01a957c4a4a17b691609bd47f6383279dcfacadf79cd77`, block 62071905 (07:44:33 UTC), status 1 |
| Gas / fee | 30,760 gas at 160 wei = 0.0000000000049216 AVAX |
| Event | `UnderwriterUpdated(0x1b22…D5aE, 0x774b…679A)` |
| Checked | `underwriter()` read back on-chain = `0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A` |
| Sent with | `forge script script/RotateUnderwriter.s.sol --rpc-url fuji --broadcast --slow` after a dry run showing only this transaction; record in `broadcast/RotateUnderwriter.s.sol/43113/run-latest.json` |

Link: https://testnet.snowtrace.io/tx/0xde83ef6cd3ba53ad2b01a957c4a4a17b691609bd47f6383279dcfacadf79cd77

### Deploy cost and timing

| tx | block (time UTC) | gas used | gas price | fee (AVAX) |
|---|---|---|---|---|
| deploy PeshinPool | 62051100 (00:08:11) | 2,272,972 | 160 wei | 0.00000000036367552 |
| market.setFunderAllowed(pool) | 62051102 (00:08:13) | 47,910 | 160 wei | 0.0000000000076656 |
| pool.setDepositorAllowed(funder) | 62051105 (00:08:16) | 47,905 | 160 wei | 0.0000000000076648 |

Total 0.000000000379 AVAX. These three were sent by forge, which does not time single transactions. With `--slow`,
forge waits for each receipt before sending the next, so the 2 s and 3 s gaps between their blocks are upper bounds
on send → receipt for the second and third. A nonce watcher polling the public RPC saw each one go from pending to
mined in 0.7–1.7 s, but the public RPC is load-balanced (the pending nonce flapped between nodes) and it rate-limited
the watcher, so treat that as indicative only. The precise timings are in the two runs below.

### Pool demo (one lifecycle, 2026-12-04 00:11:57–00:12:13 UTC)

Sent by `script/timing/pool-runs.mjs` (same calls as `script/PoolDemoFlow.s.sol`, but it sends and times each
transaction itself): the demo funder deposits 500 USDC, the seller registers a 20 USDC invoice (300 bps discount,
price 19.4 USDC, 3.9% of NAV) to the demo buyer due in 24 h, the buyer confirms, the underwriter funds it from the
pool, the buyer repays. Receivable **#5**, invoice `POOL-1796343119`, hash
`0x562802dd62a8268b02262c1128db47f6fc65bb9f4a555106c7385e908912f41a`. All transactions status 1.

**Timing method:** "send → receipt" runs from the `eth_sendRawTransaction` call to the first
`eth_getTransactionReceipt` that returns the receipt, polled every 100 ms, through the public RPC
`avalanche-fuji-c-chain-rpc.publicnode.com`. It includes the network round trips to that RPC and its propagation
delay, so it is what a user of a public RPC actually waits; block production itself is faster. "Send" is the local
clock at the moment of sending.

| step | signer | block | send (UTC) | send → receipt | gas used | fee (AVAX) | tx |
|---|---|---|---|---|---|---|---|
| funder approve 500 | funder | 62051260 | 00:11:57.414 | 2.02 s | 46,137 | 0.00000000000738192 | [`0xed895ffd…42d2fc49`](https://testnet.snowtrace.io/tx/0xed895ffd03b87c536306b81b3acac68575213afb4b2f2a0e7824e39742d2fc49) |
| funder deposit 500 | funder | 62051262 | 00:11:59.551 | 1.82 s | 121,143 | 0.00000000001938288 | [`0x971fcfc2…28d9ce7b`](https://testnet.snowtrace.io/tx/0x971fcfc2f4276db8f3c25dd8fd143d573eface74f58de55882f2138728d9ce7b) |
| seller register 20 | seller | 62051265 | 00:12:01.727 | 2.32 s | 164,796 | 0.00000000002636736 | [`0x4bf550d5…67ae8805`](https://testnet.snowtrace.io/tx/0x4bf550d57ccb3811f936c8f0b33079e6cce5c67335f20145de9d645567ae8805) |
| buyer confirm | buyer | 62051267 | 00:12:04.187 | 1.95 s | 30,624 | 0.00000000000489984 | [`0xde1531ef…8c5cfca1`](https://testnet.snowtrace.io/tx/0xde1531ef592c38792cc17f6183664fc060e0b2df119220f2ac9081b48c5cfca1) |
| underwriter fundInvoice | underwriter | 62051270 | 00:12:06.269 | 2.55 s | 199,218 | 0.00000000003187488 | [`0xa3743e2f…460ab690`](https://testnet.snowtrace.io/tx/0xa3743e2fc7b98521b3a825e708cbc62bb54d6b9f8a243a0fd1eda95e460ab690) |
| buyer approve 20 | buyer | 62051272 | 00:12:09.067 | 2.31 s | 46,137 | 0.00000000000738192 | [`0x1292bbeb…487b763c`](https://testnet.snowtrace.io/tx/0x1292bbebfdfdd039a8529315f11fc1b2279d007ff3ec1d7542de5f84487b763c) |
| buyer repay | buyer | 62051274 | 00:12:11.490 | 1.63 s | 75,322 | 0.00000000001205152 | [`0x840a2970…2d5d5a18`](https://testnet.snowtrace.io/tx/0x840a2970ef4bf28359a6a55af4e0981704b0f291d144d323ec2d97b32d5d5a18) |

Full hashes:
- funder approve 500: `0xed895ffd03b87c536306b81b3acac68575213afb4b2f2a0e7824e39742d2fc49`
- funder deposit 500: `0x971fcfc2f4276db8f3c25dd8fd143d573eface74f58de55882f2138728d9ce7b`
- seller register 20: `0x4bf550d57ccb3811f936c8f0b33079e6cce5c67335f20145de9d645567ae8805`
- buyer confirm: `0xde1531ef592c38792cc17f6183664fc060e0b2df119220f2ac9081b48c5cfca1`
- underwriter fundInvoice: `0xa3743e2fc7b98521b3a825e708cbc62bb54d6b9f8a243a0fd1eda95e460ab690`
- buyer approve 20: `0x1292bbebfdfdd039a8529315f11fc1b2279d007ff3ec1d7542de5f84487b763c`
- buyer repay: `0x840a2970ef4bf28359a6a55af4e0981704b0f291d144d323ec2d97b32d5d5a18`

| moment | block time (UTC) | NAV (USDC) | idle (USDC) | 1 share (USDC) | listed ids |
|---|---|---|---|---|---|
| before | 00:11:54 | 0 | 0 | 1 | – |
| after deposit | 00:11:59 | 500 | 500 | 1 | – |
| after funding | 00:12:07 | 500 | 480.6 | 1 | 5 |
| after repay | 00:12:11 | 500.54 | 500.54 | 1.001079 | 5 |

### Default, then recourse, through the pool (2026-12-04 00:12:13–00:24:35 UTC)

A 20 USDC invoice due 120 s after registering (receivable **#6**, invoice `POOL-1796343131`, hash
`0x349f4da9033707914f2f649981d5dd0eaa3f0a7dc5a347ce78661e8fd1da6f23`, due 1796343251 = 00:14:11 UTC). The pool
funded it; nobody repaid. Once the chain passed `dueDate + 600 s` (00:24:11), the pool's NAV had already dropped by
the invoice's cost **while its market status was still Funded** (`invoiceValue(6)` = 0, status 3). The underwriter
then marked it defaulted (NAV unchanged, as expected), and the seller repaid as recourse. All transactions status 1.

| step | signer | block | send (UTC) | send → receipt | gas used | fee (AVAX) | tx |
|---|---|---|---|---|---|---|---|
| seller register 20 (due in 120 s) | seller | 62051276 | 00:12:13.696 | 1.79 s | 164,796 | 0.00000000002636736 | [`0x749cff4d…3f2d2e2b`](https://testnet.snowtrace.io/tx/0x749cff4dfe923832dccddd766341a5b0ba305f363453ebd5875f3e673f2d2e2b) |
| buyer confirm | buyer | 62051279 | 00:12:15.597 | 2.63 s | 30,624 | 0.00000000000489984 | [`0xcd652706…2f5d0ec1`](https://testnet.snowtrace.io/tx/0xcd65270637f559380020e02806720775d5d555e111197e9c10d529662f5d0ec1) |
| underwriter fundInvoice | underwriter | 62051281 | 00:12:18.356 | 2.10 s | 185,939 | 0.00000000002975024 | [`0x04cc20ee…7f61ef73`](https://testnet.snowtrace.io/tx/0x04cc20ee155719c4ef4ea45a66b710a76daee7fbd0a83f501e753d5a7f61ef73) |
| markDefaulted | underwriter | 62051812 | 00:24:30.634 | 1.74 s | 28,562 | 0.00000000000456992 | [`0x0e078340…3b65995e`](https://testnet.snowtrace.io/tx/0x0e0783402b70aa9083e4d7940921d8faf6e12b483b8f9926c0862ac53b65995e) |
| seller approve 20 | seller | 62051815 | 00:24:32.615 | 2.38 s | 46,137 | 0.00000000000738192 | [`0xc0c0c228…fa9187ef`](https://testnet.snowtrace.io/tx/0xc0c0c228f9975817428f16e2c1dc60415efc4e58ef252ff70385303dfa9187ef) |
| seller repay (recourse) | seller | 62051817 | 00:24:35.106 | 2.21 s | 77,633 | 0.00000000001242128 | [`0x42bdbc06…aaa01b5a`](https://testnet.snowtrace.io/tx/0x42bdbc06aff0e064f697820ba862c97c8185058f31c62c35af53322eaaa01b5a) |

Full hashes:
- seller register 20 (due in 120 s): `0x749cff4dfe923832dccddd766341a5b0ba305f363453ebd5875f3e673f2d2e2b`
- buyer confirm: `0xcd65270637f559380020e02806720775d5d555e111197e9c10d529662f5d0ec1`
- underwriter fundInvoice: `0x04cc20ee155719c4ef4ea45a66b710a76daee7fbd0a83f501e753d5a7f61ef73`
- markDefaulted: `0x0e0783402b70aa9083e4d7940921d8faf6e12b483b8f9926c0862ac53b65995e`
- seller approve 20: `0xc0c0c228f9975817428f16e2c1dc60415efc4e58ef252ff70385303dfa9187ef`
- seller repay (recourse): `0x42bdbc06aff0e064f697820ba862c97c8185058f31c62c35af53322eaaa01b5a`

| moment | block time (UTC) | NAV (USDC) | idle (USDC) | 1 share (USDC) | listed ids |
|---|---|---|---|---|---|
| before | 00:12:11 | 500.54 | 500.54 | 1.001079 | 5 |
| after funding | 00:12:18 | 500.54 | 481.14 | 1.001079 | 6 |
| past grace, not marked | 00:24:28 | 481.14 | 481.14 | 0.96228 | 6 |
| after markDefaulted | 00:24:30 | 481.14 | 481.14 | 0.96228 | 6 |
| after recourse | 00:24:35 | 501.08 | 501.08 | 1.002159 | 6 |

The first state row of this table is the last row of the demo above. Receivable #6 ended `Repaid` (status 4) with
the pool as investor. Recourse paid the pool 19.94 USDC (20 face − 0.06 fee), 0.54 more than its cost, so the
share price ended above where it started.

### Checked on-chain afterwards (00:25 UTC, read directly, not from the run log)

- `totalAssets()` = 501.08 USDC = the pool's USDC balance (nothing funded is outstanding).
- Demo funder: 500,000,000,000,000 shares (500 whole shares, 12 decimals), `maxWithdraw` = 501.079999 USDC.
- `activeInvoices()` = [6] (repaid, so it is pruned at the next funding); receivables #5 and #6: status `Repaid`, investor = pool.
- Allowances funder → pool and pool → market are 0. The market holds 0 USDC.
- Each repayment sent 0.06 USDC (10% of the 0.6 yield) to the fee recipient `0x11fA…54A4`.

### Summary for "why Avalanche"

13 timed transactions: send → receipt min 1.63 s, median 2.10 s, mean 2.11 s, max 2.63 s, through a free public RPC.
Fees per transaction 0.0000000000046 – 0.0000000000319 AVAX (gas price 160 wei); all 13 together cost
0.000000000195 AVAX. **These are Fuji testnet fees**, where the base fee is near its floor; mainnet C-Chain fees are
set by the same dynamic fee mechanism under real demand and must be quoted from mainnet, not from these numbers.
For the flows this means the seller sees the funding in its wallet about 2 s after the underwriter sends
`fundInvoice`. Avalanche presents its consensus as giving fast finality without waiting for extra confirmations;
we did not measure finality separately from the receipt, so check the wording against the Avalanche docs before
quoting it in the pitch.

### Wallet balances around the two runs

Read by the run script before the demo (00:11:54 UTC) and after the recourse (00:24:35 UTC). The deploy, before
that, cost the owner 0.000000000379 AVAX and moved no USDC.

| wallet | USDC before | USDC after | change | AVAX before | AVAX after |
|---|---|---|---|---|---|
| Seller / owner `0x13C9…C629` | 1,212.3 | 1,231.1 | +18.8 (19.4 + 19.4 funding, −20 recourse) | 0.349972532957 | 0.349972532885 |
| Demo buyer `0xa2A3…b2fE` | 780 | 760 | −20 (demo repay) | 0.149971802712 | 0.149971802683 |
| Demo funder `0x9665…777a` | 1,007.2 | 507.2 | −500 (deposit; now 500 pool shares worth 501.08) | 0.199973842690 | 0.199973842663 |
| Underwriter at the time `0x1b22…D5aE` (since retired) | 0 | 0 | 0 | 0.05 | 0.049999999934 |

Raw run log (every field above, one JSON line per event, no keys): `script/timing/fuji-2026-12-04.jsonl`.

## ListingRegistry (marketplace listings, `marketplace` branch)

> **Review report, 2026-12-05 (off-chain only; nothing was sent).** Read this first.
>
> **What changed since the deploy report.** Five commits on `marketplace` (`9f58a8a`, `7cf1608`, `ab7049f`,
> `f055c3d`, `4577458`) touching only `test/ListingRegistry.t.sol`, `DEPLOYMENT.md`, `INTERFACE.md` and `RISKS.md`.
> `src/`, `script/`, `abi/` and `broadcast/` are unchanged since `c06eacf`, so the deployed, verified contract is still
> exactly the branch source. The test count is still 150 (28 for the registry): gaps were closed by adding assertions to
> existing tests, so the counts and test names the README already cites stay valid. No transaction was sent; the
> deployer's and the demo buyer's nonces are 36 and 50, unchanged since the seeding.
>
> **What the passes checked.** Six passes. Each one checked against the chain with read-only calls (archive reads at
> the stated blocks):
> - all 52 transaction hashes in the three docs (status, block, sender);
> - every address;
> - the market, superseded-market and pool sections (settings, demo balances, NAV and share-price tables, fees, timings
>   against the run log);
> - every number, hash, date and id in the registry section (calldata decoded, invoice hashes recomputed, prices from
>   `quote`, balances, nonces, live revert data, verified source on both explorers equal to `src/`).
>
> Each pass also did a clean build, all 150 tests, `forge coverage`, Slither and `forge lint`, and a test merge of
> `marketplace` into the current main in a throwaway clone outside the repo. Passes 2–6 added an independent
> reviewer, started fresh each time, that reasoned through mutations of the contract.
>
> | pass | result | fixed |
> |---|---|---|
> | 1 | findings | Tests read the warped time via `vm.getBlockTimestamp` (the `forge lint` warnings). Assertions added for unpublish after repay/default, past-due listings and listings of unconfirmed receivables. Docs now say the registry never checks due dates, that a Registered listing is not buyer-confirmed, and that the parties can replace each other's labels |
> | 2 | findings | Assertions pin the documented check order; the buyer's `Published` event is checked; funding after unlisting is checked; fuzz oracles no longer copy the contract's logic. Doc fixes: "any allowlisted funder can fund any confirmed receivable" was too broad (the market also refuses self-funding and funding past due); web filter location; rerun behaviour; `nextId` dated; main's README describes registry files main lacks until the merge |
> | 3 | findings | Assertions: the investor, the owner and fuzzed strangers can't unpublish; `ZA` is accepted; a past-due Confirmed receivable stays listable. Doc fixes: fees in exact wei; the broadcast record names commit `7f268ca` (the run came just before `c06eacf`); the tenor shortfall below; the NatSpec imprecision; README locations |
> | 4 | 1 finding | Under the documented check order, a mutant that treats the investor as a party survived. Fixed by asserting that the funder of a funded receivable gets `NotSellerOrBuyer` |
> | 5 | **no findings** | Two wording nits applied |
> | 6 | **no findings** | Nits left as they are (below) |
>
> Not re-checked by the independent reviewers, but checked by me in each pass: Slither (no findings in
> `ListingRegistry.sol`), "Pass - Verified" on Routescan and Builder Hub (re-read through their APIs), and coverage.
> The dry-run estimate of 0.00104 AVAX was reproduced as (sum of gas limits) × 0.333 gwei.
>
> **Decisions for Emir** (each time I took the option that sends nothing and changes least):
> 1. **No new tests, no source change.** The test count stays 150/28, matching the README. `src/ListingRegistry.sol` is
>    unchanged, so its imprecise NatSpec sentence stays and is disclosed in RISKS.md.
> 2. **#22 is due 11 s short of 30 days.** Due dates were computed from the script's simulation time, so measured from
>    the register blocks they are 11–53 s short of the nominal tenor. That puts #22 at 29 d 23:59:49 after registering,
>    11 s under the approved 30-day minimum. It is disclosed in the table notes below; fixing it would take
>    transactions, so I did not.
> 3. **Feature freeze.** The hackathon's freeze target was Fri 4 Dec evening ("fill in README §8.1 before feature
>    freeze", `information/raw/2026-12-02_HACKATHON.md:159`). The registry was added and deployed after it. §8.1 on
>    main now covers it. How to present that is yours to decide.
> 4. **Outside `contracts/` (not touched).** Three README corrections for the README session are listed at the end of
>    RISKS.md. Until the merge, main's README cites registry files and 150 tests that main does not have.
> 5. **Receivable #28** was registered after the seeding by `0x04301416800602033608878D29c9B41D80cDA802` (not a team
>    key I know), naming the demo buyer. It is status Registered and not listed. Nothing to do; noted because it shows
>    on the market.
> 6. **Pass-6 nits not applied**, to keep the twice-reviewed state:
>    - "a seller can name any address as buyer": the market requires a non-zero address that isn't the seller;
>    - five tests are not cited in any RISKS row;
>    - "run once" means one broadcast (a dry run also exists);
>    - the script header shows `--rpc-url fuji`, but publicnode was used;
>    - RISKS line 8 says the registry section is "at the end".
>
> **Morning checklist**
> 1. **Merge** (approval needed). In `C:\dev\hackathons\4vision\radyosu-defi`, on `main`:
>    - `git status --short -- contracts` should print nothing. Other sessions' uncommitted `web/` changes don't block
>      the merge; it only touches `contracts/`.
>    - Run `git merge --no-ff marketplace -m "Merge branch 'marketplace': ListingRegistry, six sample listings, review"`.
>    - Expected: `Merge made by the 'ort' strategy.` and 8 files changed, 2,359 insertions and 1 deletion (checked
>      against main `1e2c66b`). The 8 files: `contracts/DEPLOYMENT.md`, `INTERFACE.md` and `RISKS.md` (modified), plus
>      new `abi/ListingRegistry.abi.json`, `broadcast/DeployRegistry.s.sol/43113/run-latest.json`,
>      `script/DeployRegistry.s.sol`, `src/ListingRegistry.sol` and `test/ListingRegistry.t.sol`.
>    - If main has meanwhile changed anything under `contracts/`, expect a conflict only in those three docs.
> 2. **Test:** `cd contracts`, then `forge test`. Expected: `150 tests passed, 0 failed`.
> 3. **Remove the worktree:** `git worktree remove ..\radyosu-defi-marketplace`. It holds only git-ignored build
>    output and forge's dry-run and cache files; if git refuses, check
>    `git -C ..\radyosu-defi-marketplace status --short` is empty, then add `--force`. Then
>    `git branch -d marketplace`.
> 4. **Push** when you decide (approval needed); nothing has been pushed.
> 5. Tell the README session about the three corrections at the end of `contracts/RISKS.md`.

A separate contract next to the market. It holds and moves no funds; InvoiceMarket and PeshinPool were not changed
and not redeployed. The seller or buyer of a receivable can list it with two self-declared labels (buyer country,
sector code). A listing is a discovery flag only: it restricts no funding and hides nothing.

| | |
|---|---|
| **ListingRegistry** | `0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE` |
| **Deploy tx** | `0x855377a0b32778374e8cb30ab6bc08cd22ede88ee116772f4704dbec00845d18`, block **62116056** (2026-12-05 00:29:13 UTC); use this block as the log-scan start |
| **Constructor argument** | `market = 0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4` (the live InvoiceMarket); ABI-encoded `0x0000000000000000000000002526ce29a3f98373b2ee121ae1a899c9f140d8c4`. `market()` read back on-chain returns it |
| **Deployer** | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` (the team test key that owns the market and the pool). The registry has no owner and no admin function |
| **Source commit** | `c06eacf` on the `marketplace` branch (`src/ListingRegistry.sol`). The run itself was made from the working tree just before that commit, so forge's broadcast record names the parent commit `7f268ca`; `src/ListingRegistry.sol` is unchanged since, and the deployed runtime bytecode equals a build of `c06eacf` (metadata hash included) apart from the immutable market address |
| **Compiler** | solc 0.8.28, optimizer on (200 runs), EVM version `cancun` |
| **Verified** | Builder Hub verifier: "Pass - Verified". Routescan: "Pass - Verified" (`getsourcecode` returns `ListingRegistry`, v0.8.28+commit.7893614a, optimizer 1, 200 runs, the constructor argument above). Both at 00:30 UTC on 2026-12-05 |
| **Sent with** | `forge script script/DeployRegistry.s.sol --rpc-url <publicnode Fuji RPC> --broadcast --slow`, after a dry run that showed exactly these 19 transactions (forge's console estimate: at most 0.00104 AVAX, priced at its default 0.333 gwei maximum fee per gas; the actual price was 160 wei); record in `broadcast/DeployRegistry.s.sol/43113/run-latest.json` |
| **Cost** | 2,268,074 gas over 19 transactions at 160 wei: 362,891,840 wei = 0.000000000362891840 AVAX in total (333,492,800 wei from the deployer, 29,399,040 wei from the demo buyer) |

**Explorer links**
- Registry (Snowtrace testnet): https://testnet.snowtrace.io/address/0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE
- Registry (Builder Hub explorer): https://build.avax.network/explorer/fuji/c-chain/address/0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE
- Deploy tx: https://testnet.snowtrace.io/tx/0x855377a0b32778374e8cb30ab6bc08cd22ede88ee116772f4704dbec00845d18

### Six sample receivables (team samples, open on the live market)

Registered on the live InvoiceMarket by the deployer as seller, with the demo buyer `0xa2A3bB4fbD9B36C984b6EEB10D4ee0706A9Ab2fE`
as buyer; confirmed by the demo buyer; published in the registry by the seller. **Left unfunded** (status Confirmed).
These are team samples, not real invoices: the invoice numbers, countries and sectors are made up. Because they are
open confirmed receivables on the live market, they also appear on the existing Funder page whether or not the
marketplace page is switched on.

Invoice hash = `keccak256(abi.encodePacked(seller, invoiceNo))`. Discount `d` was chosen so the funder's annualised
yield `d / (1 − d) × 365 / days` is 8–12%. Blocks 62116058–62116095, 2026-12-05 00:29:16–00:30:02 UTC (block times). Due dates are
00:29:05 UTC on the date shown: the script's simulation time plus the tenor. **Measured from each receivable's register
block, every due date is a few seconds short of its nominal tenor** (#22 11 s, #23 18 s, #24 27 s, #25 38 s, #26 44 s,
#27 53 s), so #22 is due 29 days 23:59:49 after it was registered, 11 seconds under the 30-day lower bound of the
approval; the others are inside 30–120 days either way.

| id | invoice no | face (USDC) | price (USDC) | tenor (due) | discount bps | yield/yr | country | sector | register | confirm | publish |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 22 | `PESHIN-SAMPLE-20261205-1` | 20 | 19.868 | 30 d (2027-01-04) | 66 | ~8.1% | `DE` | 1 textiles and apparel | [`0x8e64238e…`](https://testnet.snowtrace.io/tx/0x8e64238e6b40f92a724f1607e87946661d48f77a3e94d35e75c6d36979024b91) | [`0xffb7c691…`](https://testnet.snowtrace.io/tx/0xffb7c69111d4c902fee9a17912d931b459652290294758ce3a62c9f09b72896f) | [`0x6bd0bada…`](https://testnet.snowtrace.io/tx/0x6bd0bada230f5631b7235f020ff0761ac58feb9665ab1a58a91da04902b5d075) |
| 23 | `PESHIN-SAMPLE-20261205-2` | 15 | 14.8335 | 45 d (2027-01-19) | 111 | ~9.1% | `IT` | 2 automotive and parts | [`0x9e09e121…`](https://testnet.snowtrace.io/tx/0x9e09e121e7e972096675cdc00b1935d05a6c8fbd684663dc1b388c78ef45c023) | [`0xbdd3f61b…`](https://testnet.snowtrace.io/tx/0xbdd3f61bc0d71876a530b5e4bcba5ef32f3f1471d95653641f9316e33d96d80d) | [`0x94a1ae63…`](https://testnet.snowtrace.io/tx/0x94a1ae6317b482b9b5f5bbf0c5102f833464fc4b7d0d29512811b3849c74400f) |
| 24 | `PESHIN-SAMPLE-20261205-3` | 18 | 17.7048 | 60 d (2027-02-03) | 164 | ~10.1% | `GB` | 3 machinery | [`0x0f45013a…`](https://testnet.snowtrace.io/tx/0x0f45013abb9c3a5ad86341270351c2aab66fa98e0f4545426523102efc1a4499) | [`0xbfa0e2f4…`](https://testnet.snowtrace.io/tx/0xbfa0e2f455cbcf66827a39e7c19497db086430923c4499c2890b7b2faa823458) | [`0xa52e2e1e…`](https://testnet.snowtrace.io/tx/0xa52e2e1ec6726e8fc32cbb550ecaf8c7d3f99aef3f4f26106ddb1795cd64512b) |
| 25 | `PESHIN-SAMPLE-20261205-4` | 12 | 11.754 | 75 d (2027-02-18) | 205 | ~10.2% | `US` | 4 furniture | [`0x84cddc8c…`](https://testnet.snowtrace.io/tx/0x84cddc8c88c61bd9f72fb2662fe76d09a10a6443821e81c7c2937cd3a87076dd) | [`0xfbf3c30c…`](https://testnet.snowtrace.io/tx/0xfbf3c30c8c050ef6a3a9cd3fb94da3ae215216af0c902f8ce37a4c09ffb87632) | [`0x83b4b0f7…`](https://testnet.snowtrace.io/tx/0x83b4b0f7a1f24478ef230849f5afa7596080bf428558df0e14956e2fb07ad271) |
| 26 | `PESHIN-SAMPLE-20261205-5` | 20 | 19.468 | 90 d (2027-03-05) | 266 | ~11.1% | `NL` | 5 food and agriculture | [`0x2cf31d52…`](https://testnet.snowtrace.io/tx/0x2cf31d526029c525a06cc35df3d47503eb513cba01331b91a2a3fa21930d9ee0) | [`0x1bc2fa1c…`](https://testnet.snowtrace.io/tx/0x1bc2fa1c77ce24b451fde388985fa61c9aa169da27d5921686fa9d8dae7d7c3a) | [`0xd78a52f1…`](https://testnet.snowtrace.io/tx/0xd78a52f1116a02e2e6f2728b5c1e6504ec34efa7f3597b10a1cce950a125b7d0) |
| 27 | `PESHIN-SAMPLE-20261205-6` | 16 | 15.4 | 120 d (2027-04-04) | 375 | ~11.9% | `AE` | 7 steel and metals | [`0xc02cd3c7…`](https://testnet.snowtrace.io/tx/0xc02cd3c7763fe3f088b6fc2c39501449abd1cfb00cbb20b3c288f88b56d8ddb6) | [`0x9b4bb4c9…`](https://testnet.snowtrace.io/tx/0x9b4bb4c9fe5f908c1ceeecbca335cfc3b14717a2486558816ab8996ac93d595a) | [`0x08a5884c…`](https://testnet.snowtrace.io/tx/0x08a5884c12d01cc6e0a3767fa65fe3d828f85b1c0c06f9d8968adc495c4fbddd) |

Full hashes:
- id 22: register `0x8e64238e6b40f92a724f1607e87946661d48f77a3e94d35e75c6d36979024b91`, confirm `0xffb7c69111d4c902fee9a17912d931b459652290294758ce3a62c9f09b72896f`, publish `0x6bd0bada230f5631b7235f020ff0761ac58feb9665ab1a58a91da04902b5d075`
- id 23: register `0x9e09e121e7e972096675cdc00b1935d05a6c8fbd684663dc1b388c78ef45c023`, confirm `0xbdd3f61bc0d71876a530b5e4bcba5ef32f3f1471d95653641f9316e33d96d80d`, publish `0x94a1ae6317b482b9b5f5bbf0c5102f833464fc4b7d0d29512811b3849c74400f`
- id 24: register `0x0f45013abb9c3a5ad86341270351c2aab66fa98e0f4545426523102efc1a4499`, confirm `0xbfa0e2f455cbcf66827a39e7c19497db086430923c4499c2890b7b2faa823458`, publish `0xa52e2e1ec6726e8fc32cbb550ecaf8c7d3f99aef3f4f26106ddb1795cd64512b`
- id 25: register `0x84cddc8c88c61bd9f72fb2662fe76d09a10a6443821e81c7c2937cd3a87076dd`, confirm `0xfbf3c30c8c050ef6a3a9cd3fb94da3ae215216af0c902f8ce37a4c09ffb87632`, publish `0x83b4b0f7a1f24478ef230849f5afa7596080bf428558df0e14956e2fb07ad271`
- id 26: register `0x2cf31d526029c525a06cc35df3d47503eb513cba01331b91a2a3fa21930d9ee0`, confirm `0x1bc2fa1c77ce24b451fde388985fa61c9aa169da27d5921686fa9d8dae7d7c3a`, publish `0xd78a52f1116a02e2e6f2728b5c1e6504ec34efa7f3597b10a1cce950a125b7d0`
- id 27: register `0xc02cd3c7763fe3f088b6fc2c39501449abd1cfb00cbb20b3c288f88b56d8ddb6`, confirm `0x9b4bb4c9fe5f908c1ceeecbca335cfc3b14717a2486558816ab8996ac93d595a`, publish `0x08a5884c12d01cc6e0a3767fa65fe3d828f85b1c0c06f9d8968adc495c4fbddd`

### Checked on-chain afterwards (read directly, not from the script log)

- `market()` on the registry returns `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4`; the market's `nextId` was 28 at block 62116095, right after
  seeding (later receivables have been registered on the market since, starting with #28).
- `getReceivable(22…27)`: each has seller `0x13C9…C629`, buyer `0xa2A3…b2fE`, investor zero, `fundedAmount` 0,
  status 2 (Confirmed), and the face, discount and due date in the table.
- `getListing(22…27)`: each returns `listed = true`, the country and sector in the table, `publishedBy` the seller, and
  `publishedAt` between 1796430561 and 1796430602.
- All 19 receipts have status 1.
- The permission check on the live registry, by read-only `eth_call` (no transaction): `publish(22, "DE", 1)` from
  `0x…dEaD` reverts with `NotSellerOrBuyer()` (`0xc8eb7947`); `publish(22, "IT", 2)` from the demo buyer reverts with
  `AlreadyListed(22)`; `unpublish(999)` from the seller reverts with `NotListed(999)`.

### Wallet balances around the deploy and seeding (read with `cast` before 00:29 and after 00:30 UTC)

| wallet | USDC before | USDC after | AVAX before | AVAX after |
|---|---|---|---|---|
| Deployer / seller `0x13C9…C629` | 1,250.6 | 1,250.6 | 0.349972532853417600 | 0.349972532519924800 |
| Demo buyer `0xa2A3…b2fE` | 693.5 | 693.5 | 0.049971802455222320 | 0.049971802425823280 |

No USDC moved: registering, confirming and publishing transfer nothing.
