# InvoiceMarket on Fuji: deployment record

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
| allowlisted funders | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` (demo funder) |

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
The keys live only in `contracts/.env`, which is gitignored and was never committed or printed.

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
