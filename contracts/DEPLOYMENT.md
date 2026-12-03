# InvoiceMarket on Fuji: deployment record

| | |
|---|---|
| **Network** | Avalanche Fuji C-Chain, chain id 43113 |
| **InvoiceMarket** | `0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284` |
| **Deploy tx** | `0xe61a60799609b83112dc206ba4696e59e5c53d431d8cc08f62799545b9d1971c` |
| **Deploy block** | 62041813 (2026-12-03 19:52:38 UTC) |
| **Funder allowlist tx** | `0xa765bf6a82a4f1e5d87df5ea85d8bbee6db09b3bc6f1ee1422e7acd6133e45af` (block 62041815) |
| **Source commit** | `5811dbf` (`contracts/src/InvoiceMarket.sol`) |
| **Compiler** | solc 0.8.28, optimizer on (200 runs), EVM version `cancun` |
| **Verified** | Builder Hub verifier ("Pass - Verified") and Routescan ("Pass - Verified"), 2026-12-03 |
| **Gas** | 1,432,686 (deploy) + 47,910 (allowlist), at 160 wei/gas: 236,895,360 wei in total (about 2.4e-10 AVAX) |

**Explorer links**
- Contract (Snowtrace testnet, run by Routescan): https://testnet.snowtrace.io/address/0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284
- Contract (Avalanche Builder Hub explorer): https://build.avax.network/explorer/fuji/c-chain/address/0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284
- Deploy tx: https://testnet.snowtrace.io/tx/0xe61a60799609b83112dc206ba4696e59e5c53d431d8cc08f62799545b9d1971c
- Allowlist tx: https://testnet.snowtrace.io/tx/0xa765bf6a82a4f1e5d87df5ea85d8bbee6db09b3bc6f1ee1422e7acd6133e45af

## Constructor arguments and settings (read back on-chain after deploy)

| parameter | value |
|---|---|
| `usdc` | `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` (hackathon DEX USDC, 6 decimals, symbol USDC) |
| `owner` | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` (the deployer) |
| `feeRecipient` | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` (the deployer) |
| `feeBps` | 1000 (10% of the funder's yield) |
| `gracePeriod` | 600 seconds (immutable). **Demo value:** it lets a receivable that is due in a few minutes be marked defaulted about 10 minutes later, on stage. A real deployment would use days (e.g. 7–30 days, in line with commercial payment terms). Since it can't be changed, that means a new deployment |
| allowlisted funders | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` (demo funder) |

ABI-encoded constructor args (for re-verification):
`0x0000000000000000000000004b0a3494dfe605bedd545c5c16e6282ad79e562a00000000000000000000000013c9c7c401b226b02b47357ea9c8ce0b75aec62900000000000000000000000013c9c7c401b226b02b47357ea9c8ce0b75aec62900000000000000000000000000000000000000000000000000000000000003e80000000000000000000000000000000000000000000000000000000000000258`

## Demo accounts (Fuji test keys only)

| role | address |
|---|---|
| Deployer, owner, fee recipient **and** demo seller | `0x13C9c7C401B226b02b47357eA9c8cE0b75AEC629` |
| Demo buyer | `0xa2A3bB4fbD9B36C984b6EEB10D4ee0706A9Ab2fE` |
| Demo funder (allowlisted) | `0x96657F3f194fA62894744cE9eAE166bDC0E8777a` |

The seller is the same account as the owner and fee recipient, so in the demo the protocol fee goes back to
the seller. That is a demo shortcut, not the production setup, where the owner would be a multisig and
the fee recipient a separate treasury.

The keys live only in `contracts/.env`, which is gitignored and was never committed or printed.

## How it was deployed and verified

Run from `contracts/` with `PRIVATE_KEY` and `FUNDERS` in `contracts/.env`:

```powershell
forge script script/Deploy.s.sol --rpc-url fuji --broadcast --slow
```

Forge's record of the broadcast is in `broadcast/Deploy.s.sol/43113/run-latest.json`.

Verification commands (the Builder Hub settings come from the Avalanche docs at
build.avax.network/docs/tooling/contract-verification; Routescan's endpoint is its Etherscan-compatible API):

```powershell
forge verify-contract --chain-id 43113 --verifier custom --verifier-url https://build.avax.network/api/verify/43113/api --verifier-api-key builder-hub --constructor-args <ARGS> 0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284 src/InvoiceMarket.sol:InvoiceMarket
```
```powershell
forge verify-contract --chain-id 43113 --verifier etherscan --verifier-url https://api.routescan.io/v2/network/testnet/evm/43113/etherscan --etherscan-api-key verifyContract --constructor-args <ARGS> 0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284 src/InvoiceMarket.sol:InvoiceMarket
```

## Demo transactions

One full lifecycle was run on Fuji on 2026-12-03, between 19:55:54 and 19:56:12 UTC (blocks 62041931–62041943), with
`script/DemoFlow.s.sol` and the three demo keys above. All six transactions succeeded (status 1).

- **Receivable id:** 1
- **Invoice number:** `DEMO-1796327747`
- **Invoice hash:** `0x8f5ae1670dd706fd5b12b094a0d9e596603dfe989227ad2a04f2af9f3b63e5ce` = `keccak256(abi.encodePacked(seller, "DEMO-1796327747"))`, the same scheme as the web app's invoice-number path
- **Terms:** face 100 USDC, discount 300 bps (price 97 USDC), due 1796414147 (24 h after registering)

| step | signer | block | tx |
|---|---|---|---|
| register | seller | 62041931 | [`0x4e8038b8…b3112fa1`](https://testnet.snowtrace.io/tx/0x4e8038b884f6cc95c107f995565f38c157a3f85cff2531ac6884e10db3112fa1) |
| confirm | buyer | 62041932 | [`0x64b8e482…97cba0cf`](https://testnet.snowtrace.io/tx/0x64b8e482624d5e803361885202264181adec17c8138d3314afcf6e9097cba0cf) |
| approve 97 USDC | funder | 62041934 | [`0xddce6ccb…25065c79`](https://testnet.snowtrace.io/tx/0xddce6ccbbcb162b6a76bf1bec36f1473bdeb866f1690da74e4253ce825065c79) |
| fund | funder | 62041936 | [`0x5ca9b29f…39bf4bbb`](https://testnet.snowtrace.io/tx/0x5ca9b29f33ceb39483c33b801bafd3fca1cede823d0bb007c94c251439bf4bbb) |
| approve 100 USDC | buyer | 62041939 | [`0x05432c4a…3a1aed6c`](https://testnet.snowtrace.io/tx/0x05432c4a2b42717a0bdfa8d1e01bfb95816b461d54c94f364ec3d89e3a1aed6c) |
| repay | buyer | 62041943 | [`0x130f10a9…bb0d8297`](https://testnet.snowtrace.io/tx/0x130f10a96dd704a85a972e1a6fdf0c877507978075fe9c98f05b4df4bb0d8297) |

Full hashes:
- register: `0x4e8038b884f6cc95c107f995565f38c157a3f85cff2531ac6884e10db3112fa1`
- confirm: `0x64b8e482624d5e803361885202264181adec17c8138d3314afcf6e9097cba0cf`
- approve 97 USDC: `0xddce6ccbbcb162b6a76bf1bec36f1473bdeb866f1690da74e4253ce825065c79`
- fund: `0x5ca9b29f33ceb39483c33b801bafd3fca1cede823d0bb007c94c251439bf4bbb`
- approve 100 USDC: `0x05432c4a2b42717a0bdfa8d1e01bfb95816b461d54c94f364ec3d89e3a1aed6c`
- repay: `0x130f10a96dd704a85a972e1a6fdf0c877507978075fe9c98f05b4df4bb0d8297`

**Checked on-chain afterwards:**
- `getReceivable(1)`: status `Repaid` (4), investor = demo funder, fundedAmount = 97 USDC, feeBps = 1000.
- `idOfHash(seller, hash)` = 1.
- **USDC movements** (all three started at 1,000):
  - Seller, who is also the fee recipient: 1,097.3 (+97 funding, +0.3 fee).
  - Buyer: 900 (−100).
  - Funder: 1,002.7 (−97, +99.7).
- The market holds 0 USDC, and every allowance to the market is back at 0, because each approval was for the exact amount.

To run another lifecycle (each run uses a new, timestamped invoice number):

```powershell
$env:MARKET_ADDRESS = "0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284"
```
```powershell
forge script script/DemoFlow.s.sol --rpc-url fuji --broadcast --slow
```

Forge's record of this run is in `broadcast/DemoFlow.s.sol/43113/run-latest.json`.
