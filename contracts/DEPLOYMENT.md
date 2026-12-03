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
| `gracePeriod` | 600 seconds (immutable) |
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

**Not run yet**: waiting for the team's OK. `script/DemoFlow.s.sol` runs register → confirm → fund → repay
with the three keys above (100 USDC face, 3% discount: the funder pays 97, the buyer repays 100, the funder
gets 99.7, the fee recipient gets 0.3). It has been tested end to end on a local fork only.
The transaction hashes will be recorded here after it runs:

```powershell
$env:MARKET_ADDRESS = "0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284"
```
```powershell
forge script script/DemoFlow.s.sol --rpc-url fuji --broadcast --slow
```

| step | signer | tx |
|---|---|---|
| register | seller | – |
| confirm | buyer | – |
| approve (price) | funder | – |
| fund | funder | – |
| approve (face) | buyer | – |
| repay | buyer | – |
