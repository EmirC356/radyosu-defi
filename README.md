# Peshin

**On-chain dollar funding for Turkish exporters' open-account receivables: the exporter gets its money today, the funder earns the discount, and a smart contract enforces the rules.**

<!-- Optional: a logo or a hero screenshot. Put images in docs/assets/. -->
<!-- ![Screenshot](docs/assets/hero.png) -->

---

## 1. At a glance

<!-- The jury reads this table first. Every row is required unless it says optional. Use full URLs. -->

| | |
|---|---|
| **Event** | DeFi Hackathon · 4Vision × Team1 Türkiye · 2–5 Dec 2026 · Arkhaus İstanbul |
| **Challenge / track** | Real-World Assets; Lending & Yield |
| **Short description** | A Turkish SME exporter that sells abroad on open account carries what is really the foreign buyer's risk, but borrows against it at home. PeshinPool is funded risk participation behind one licensed factoring company: the factoring company, as underwriter, takes on buyer-confirmed dollar receivables and collects them, and the institutions it names (participating institutions) put USDC into the pool and share collections and losses by their shares, within caps fixed in the contract. In the demo the team's test keys play these roles (section 13). On Fuji, a receivable left unpaid past its due date and grace period lowered the share price for every participating institution from 1.001079 to 0.962280 USDC, and the exporter's recourse payment brought it back to 1.002159. Nothing is funded before the buyer confirms the debt, the money goes straight to the exporter, and when the buyer repays, the funder gets the face amount minus our fee, which comes out of the funder's yield (10% of it) at repayment; a single allowlisted funder can also fund a receivable directly. Funding rules, repayment and default are enforced by the contracts on Avalanche; document checks, the bank payout and collection stay off-chain. |
| **Repository** | https://github.com/EmirC356/radyosu-defi |
| **Live demo** | [peshin-xi.vercel.app](https://peshin-xi.vercel.app) |
| **Demo video** | [https://drive.google.com/file/d/1qinkXfNhG6VeV6NgsDM86BG3qN3oZ_W8/view?usp=sharing](https://drive.google.com/file/d/1qinkXfNhG6VeV6NgsDM86BG3qN3oZ_W8/view?usp=sharing) |
| **Pitch deck** | N/A (shown to the jury in person) |
| **Network** | Avalanche Fuji (43113); the same market and pool also run on Peshin L1, chain ID 77551 (section 3.3) |
| **L1 bonus claimed** | Yes: Peshin L1, chain ID 77551 (section 3.3) |
| **Tech stack** | Solidity 0.8.28, Foundry, OpenZeppelin Contracts 5.7.0, Next.js 16, React 19, wagmi 3, viem 2, TanStack Query 5, Tailwind CSS 4 |
| **Team** | Emir Ceylan, Ada Sarabil, Naz Zağlı ([Team](#14-team)) |
| **Status** | Prototype with mocked parts (section 13) |

## 2. Event partner technologies

<!--
Avalanche is the partner of this event, and Avalanche Integration is 20% of
the score. Describe the feature that relies on it, not just "we deployed on
Avalanche". A project that would work the same on any EVM chain scores in the
middle; that is fine if it is true. DT Cloud and Boundless support the event;
list them if you used them.
-->

**Partner(s) of this event:** Avalanche (main). DT Cloud and Boundless (supporters).

**Did you use the partner's products?** Yes.

**What Avalanche does in this product:** We use no price oracle, because no price is involved: every amount is fixed in USDC when the receivable is registered. The `InvoiceMarket` and `PeshinPool` contracts run on Avalanche's C-Chain (the Fuji testnet today): every register, confirm, fund and repay, and every pool deposit and withdrawal, is a C-Chain transaction, and the contracts enforce the funding rules, repayment, default and the pool's caps there. The code is portable; the deployment target is not. The contracts would run on any EVM chain, and we say so; we chose Avalanche for where they are meant to run:

- **The main goal: a permissioned Avalanche L1 for the licensed parties** (factoring companies and allowlisted funders). Two layers of permission: the chain decides who may send transactions and deploy contracts, and the contract decides who may fund. We run one: Peshin L1, an Avalanche L1 on Fuji with the same `InvoiceMarket` and `PeshinPool`, where the node refused an address that is not on the allowlist (section 3.3). It has a single validator on a team laptop, and the product judges try runs on Fuji C-Chain. We claim the L1 bonus for it (section 3.3).
- **Stablecoin liquidity on C-Chain**, where the dollar capital for funding would come from.

**Measured on Fuji, as evidence rather than as the reason:** speed is not why we chose Avalanche, since a 90-day receivable is no better off funded in 2 seconds than in 20 minutes. During the pool demo on Fuji (testnet, section 3.2), 13 transactions took a median of 2.10 s from sending to receipt (1.63 s at the fastest, 2.63 s at the slowest), sent through a free public RPC, so the time includes the round trips to that RPC. The two pool fundings reached the exporter's wallet 2.55 s and 2.10 s after the underwriter sent them. Testnet fees say nothing about mainnet cost: Fuji's base fee was 10 wei per gas during all our runs, and our transactions paid between 160 wei and 0.17 gwei per gas depending on the tip the sending tool offered. Our timings are to the receipt; we did not measure finality separately. The Avalanche docs give Snowman consensus, which the C-Chain uses, about 1 second of acceptance latency, after which a decision is final and irreversible ([Snowman Consensus](https://build.avax.network/docs/primary-network/avalanche-consensus), read on 4 Dec 2026).

**What you would lose on another EVM chain:** Not the code: the same contract source runs on Fuji C-Chain and on Peshin L1, and it would run on any EVM chain. We would lose permission at the chain level: on a shared chain we can only put the gate inside our contracts, and cannot decide who may transact on the network at all. We would also lose our own gas token (on Peshin L1 it is PSH, so the parties don't need AVAX) and C-Chain's stablecoin liquidity.

| Partner | Product | What it does in your project | How central is it? |
|---|---|---|---|
| Avalanche | Fuji C-Chain (testnet) | Runs the `InvoiceMarket`, `PeshinPool` and `ListingRegistry` contracts. Every register, confirm, fund and repay, and every pool deposit, funding and withdrawal, is a Fuji transaction, and the web app reads receivable and pool state from Fuji | Core (the project does not work without it) |
| Avalanche | Avalanche L1 (Subnet-EVM on Fuji, transaction and contract-deployer allowlist precompiles) | Peshin L1 runs the same `InvoiceMarket` and `PeshinPool` with a test dollar: only allowlisted addresses can send transactions and only the admin can deploy contracts. One full funding cycle ran on it (section 3.3) | Supporting (the product judges try runs on Fuji C-Chain) |
| Avalanche | Builder Hub contract verifier | The source of all three contracts is verified through it (and on Routescan) | Minor |

**Bonus tasks attempted:** the L1 bonus, on Peshin L1 (section 3.3).

## 3. Onchain deployments

<!--
Every contract the product uses and every transaction the demo shows, also
listed in hackathon.json. scripts/check-submission.mjs checks each address for
code, each deploy transaction for its date, each demo transaction for success,
and the explorer for verified source. If your project deploys nothing, write
"N/A" and one line on why (expect a low Avalanche Integration score).
-->

### 3.1 Contracts

| Network | Contract / purpose | Address | Explorer link | Verified source |
|---|---|---|---|---|
| Avalanche Fuji (43113) | `InvoiceMarket`: registers receivables, records the buyer's confirmation, and moves USDC directly between the parties on `fund` and `repay` (it never holds USDC) | `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4` | [Snowtrace](https://testnet.snowtrace.io/address/0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4) · [deploy tx](https://testnet.snowtrace.io/tx/0x37292e8a0cb55a8ae1e8c3a870dacce3d305e8c2514bec15aa01a004439b6eb2) | Yes (Routescan and Avalanche Builder Hub) |
| Avalanche Fuji (43113) | `PeshinPool`: ERC-4626 vault. Allowlisted participating institutions put in USDC and get shares; an underwriter funds buyer-confirmed receivables on `InvoiceMarket` from the pool's idle cash, within caps the contract enforces. It holds the participating institutions' USDC | `0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599` | [Snowtrace](https://testnet.snowtrace.io/address/0x68D92B4E3982F7D50c5DD8Da07669075BcCf6599) · [deploy tx](https://testnet.snowtrace.io/tx/0x50b9af216802e0bf8e1e43d09e0948763c2a319eba30115f06a642b8a8151593) | Yes (Routescan and Avalanche Builder Hub) |
| Avalanche Fuji (43113) | `ListingRegistry`: marketplace listings. The seller or the buyer of a receivable on `InvoiceMarket` can list it with two self-declared labels (buyer country, sector). A discovery flag only: it holds and moves no funds, restricts no funding and hides nothing | `0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE` | [Snowtrace](https://testnet.snowtrace.io/address/0x41A909c5beBbDc20C2FAD44a6E6E5A87E0DAa3cE) · [deploy tx](https://testnet.snowtrace.io/tx/0x855377a0b32778374e8cb30ab6bc08cd22ede88ee116772f4704dbec00845d18) | Yes (Routescan and Avalanche Builder Hub) |

`InvoiceMarket` was deployed in block 62042630 (2026-12-03 20:16:20 UTC). Settings, read back on-chain: token = the hackathon's Fuji test USDC `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` (6 decimals, not our contract), fee = 1000 bps of the funder's yield, fee recipient `0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4`, grace period 600 s (a demo value, see section 13). Allowlisted funders: the demo funder ([allowlist tx](https://testnet.snowtrace.io/tx/0xf1d4fd5968971a3b608ee0ef8f7176b92635760cc06585becc696ac5ee25dd11)) and, since 2026-12-04, `PeshinPool` ([allowlist tx](https://testnet.snowtrace.io/tx/0xb88dbf9976260667e10b3d8173204927b0678ac35e64bcd80172986598b67d0f)).

`PeshinPool` was deployed in block 62051100 (2026-12-04 00:08:11 UTC) against the live market, which was not changed. Settings, read back on-chain: one receivable's price at most 20% of the pool's value (NAV), all funded receivables of one buyer at most 30%, due date at most 120 days ahead, at most 20 receivables tracked; shares "Peshin Pool USDC" (pshUSDC, 12 decimals); participating institution allowlisted at deployment: the demo funder ([allowlist tx](https://testnet.snowtrace.io/tx/0xffdc3dd3253b9cfc6531db461db77a22a6d5e382e736540513f5a73190e4028c)); underwriter `0x774b1174c2f3EB87b7A2867602aD3ef7af1F679A`. Full record of both contracts: [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md).

`ListingRegistry` was deployed in block 62116056 (2026-12-05 00:29:13 UTC) against the live market; neither the market nor the pool was changed. It has no owner and no admin function; its one setting, the market address, is immutable and reads back on-chain as `0x2526ce29A3f98373b2ee121aE1A899c9F140D8c4`. Source: `contracts/src/ListingRegistry.sol` (commit `c06eacf`); full record in [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md) (ListingRegistry section). The same run registered, confirmed and listed six sample receivables (section 3.2). Deployed and verified; the marketplace page reads it (section 6).

A first deployment of the same source, `0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284` (block 62041813), is superseded: its fee recipient was the deployer, and the app no longer uses it.

### 3.2 Transactions the demo shows

| What happens | Network | Explorer link |
|---|---|---|
| **Pool, receivable #5:** the participating institution (the demo funder) approves 500 USDC to the pool | Avalanche Fuji | [0xed895ffd…42d2fc49](https://testnet.snowtrace.io/tx/0xed895ffd03b87c536306b81b3acac68575213afb4b2f2a0e7824e39742d2fc49) |
| The participating institution deposits 500 USDC into `PeshinPool` and gets 500 shares | Avalanche Fuji | [0x971fcfc2…28d9ce7b](https://testnet.snowtrace.io/tx/0x971fcfc2f4276db8f3c25dd8fd143d573eface74f58de55882f2138728d9ce7b) |
| Seller registers receivable #5 (invoice `POOL-1796343119`, face 20 USDC, 300 bps discount, due in 24 h) | Avalanche Fuji | [0x4bf550d5…67ae8805](https://testnet.snowtrace.io/tx/0x4bf550d57ccb3811f936c8f0b33079e6cce5c67335f20145de9d645567ae8805) |
| Buyer confirms receivable #5 | Avalanche Fuji | [0xde1531ef…8c5cfca1](https://testnet.snowtrace.io/tx/0xde1531ef592c38792cc17f6183664fc060e0b2df119220f2ac9081b48c5cfca1) |
| Underwriter funds it from the pool: 19.4 USDC goes from the pool to the seller | Avalanche Fuji | [0xa3743e2f…460ab690](https://testnet.snowtrace.io/tx/0xa3743e2fc7b98521b3a825e708cbc62bb54d6b9f8a243a0fd1eda95e460ab690) |
| Buyer approves 20 USDC to the market | Avalanche Fuji | [0x1292bbeb…487b763c](https://testnet.snowtrace.io/tx/0x1292bbebfdfdd039a8529315f11fc1b2279d007ff3ec1d7542de5f84487b763c) |
| Buyer repays 20 USDC: 19.94 to the pool, 0.06 fee to the fee recipient; the pool's value goes from 500 to 500.54 USDC | Avalanche Fuji | [0x840a2970…2d5d5a18](https://testnet.snowtrace.io/tx/0x840a2970ef4bf28359a6a55af4e0981704b0f291d144d323ec2d97b32d5d5a18) |
| **Pool, receivable #6 (default, then recourse):** seller registers receivable #6 (invoice `POOL-1796343131`, face 20 USDC, due 120 s later) | Avalanche Fuji | [0x749cff4d…3f2d2e2b](https://testnet.snowtrace.io/tx/0x749cff4dfe923832dccddd766341a5b0ba305f363453ebd5875f3e673f2d2e2b) |
| Buyer confirms receivable #6 | Avalanche Fuji | [0xcd652706…2f5d0ec1](https://testnet.snowtrace.io/tx/0xcd65270637f559380020e02806720775d5d555e111197e9c10d529662f5d0ec1) |
| Underwriter funds it from the pool (19.4 USDC to the seller); nobody repays | Avalanche Fuji | [0x04cc20ee…7f61ef73](https://testnet.snowtrace.io/tx/0x04cc20ee155719c4ef4ea45a66b710a76daee7fbd0a83f501e753d5a7f61ef73) |
| After the due date plus the 600 s grace period, the underwriter marks it defaulted (the pool had already written it down to zero) | Avalanche Fuji | [0x0e078340…3b65995e](https://testnet.snowtrace.io/tx/0x0e0783402b70aa9083e4d7940921d8faf6e12b483b8f9926c0862ac53b65995e) |
| Seller approves 20 USDC to the market | Avalanche Fuji | [0xc0c0c228…fa9187ef](https://testnet.snowtrace.io/tx/0xc0c0c228f9975817428f16e2c1dc60415efc4e58ef252ff70385303dfa9187ef) |
| Seller repays as recourse: 19.94 USDC to the pool, 0.06 fee to the fee recipient; the pool's value goes from 481.14 back to 501.08 USDC, and one share from 0.962280 to 1.002159 USDC | Avalanche Fuji | [0x42bdbc06…aaa01b5a](https://testnet.snowtrace.io/tx/0x42bdbc06aff0e064f697820ba862c97c8185058f31c62c35af53322eaaa01b5a) |
| **Single funder, receivable #1:** seller registers receivable #1 (invoice `DEMO-1796329201`, face 100 USDC, 300 bps discount, due in 24 h) | Avalanche Fuji | [0x2c8d8821…74cfd2d0](https://testnet.snowtrace.io/tx/0x2c8d882197f2e186a3b553dc36cafbcb5cae7feb0fa03d7493a5719674cfd2d0) |
| Buyer confirms the debt on-chain | Avalanche Fuji | [0x39240bb4…e729e366](https://testnet.snowtrace.io/tx/0x39240bb4d93c5551949e1a4b53d6ad6fbc239d5e94644f37c5146b1de729e366) |
| Funder approves 97 USDC to the market | Avalanche Fuji | [0x1f19163d…cb214219](https://testnet.snowtrace.io/tx/0x1f19163d78d28c4cecae74bbd2c20cc963c0f3444717238c62b4a625cb214219) |
| Funder funds it: 97 USDC goes from the funder straight to the seller | Avalanche Fuji | [0xf1b93d2d…92c28a85](https://testnet.snowtrace.io/tx/0xf1b93d2d7a3586b113ed14f3017c8a5f71fdd8ce4a1bcbae4414988b92c28a85) |
| Buyer approves 100 USDC to the market | Avalanche Fuji | [0xfe906e27…0eea31a7](https://testnet.snowtrace.io/tx/0xfe906e275c02723521f4974a27ce847678e11bf4c0d9114da2f6c0d00eea31a7) |
| Buyer repays 100 USDC: 99.7 to the funder, 0.3 fee to the fee recipient | Avalanche Fuji | [0x1f9b9fde…17db41e4](https://testnet.snowtrace.io/tx/0x1f9b9fde0edb39c759931b8bbf3cbff1b64ebb4e6e5c778e71aeebe017db41e4) |

The first thirteen transactions run through `PeshinPool`, on 2026-12-04 between 00:11:57 and 00:24:35 UTC (blocks 62051260–62051817). They were sent and timed by `contracts/script/timing/pool-runs.mjs`, whose receivable #5 run makes the same calls as `contracts/script/PoolDemoFlow.s.sol`; the demo funder is the participating institution. Receivable #6 shows a default through the pool: once it was past its due date plus the grace period, the pool counted it at zero even before it was marked defaulted, so one share fell from 1.001079 to 0.962280 USDC for every participating institution, and the seller's recourse payment brought it back to 1.002159 USDC. Checked on-chain afterwards: receivables #5 and #6 are `Repaid` with the pool as funder. The pool values above are as of that run (00:25 UTC); later test runs change them. None of these transactions were sent through the web app. Details: [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md).

The last six transactions are one full lifecycle of receivable #1 with a single funder, sent on 2026-12-03 between 20:20:10 and 20:20:22 UTC (blocks 62042767–62042778) by `contracts/script/DemoFlow.s.sol` with the team's Fuji test wallets (seller, demo buyer, demo funder). Checked on-chain afterwards: receivable #1 is `Repaid`, and the market holds 0 USDC.

**Six sample receivables for the marketplace, #22 to #27 (team samples, not real invoices).** Sent on 2026-12-05 between 00:29:16 and 00:30:02 UTC (blocks 62116058–62116095) by `contracts/script/DeployRegistry.s.sol`, in the same run as the registry's deployment: the team's test key registered each one on `InvoiceMarket` as seller with the demo buyer as buyer, the demo buyer confirmed it, and the seller listed it in `ListingRegistry`. The invoice numbers (`PESHIN-SAMPLE-20261205-1` to `-6`), countries and sectors are made up (mock 9 in section 13). Discounts were set so the funder's yield is about 8–12% a year. They were left unfunded (status `Confirmed` when checked at 00:30 UTC on 5 Dec 2026), and as open confirmed receivables they also appear on the Funder page (the registry adds no condition to funding). No USDC moved in these transactions.

| Receivable | Face (USDC) | Price (USDC) | Term (due date) | Buyer country | Sector | Register | Confirm | List |
|---|---|---|---|---|---|---|---|---|
| #22 | 20 | 19.868 | 30 days (2027-01-04) | `DE` | 1 textiles and apparel | [0x8e64238e…](https://testnet.snowtrace.io/tx/0x8e64238e6b40f92a724f1607e87946661d48f77a3e94d35e75c6d36979024b91) | [0xffb7c691…](https://testnet.snowtrace.io/tx/0xffb7c69111d4c902fee9a17912d931b459652290294758ce3a62c9f09b72896f) | [0x6bd0bada…](https://testnet.snowtrace.io/tx/0x6bd0bada230f5631b7235f020ff0761ac58feb9665ab1a58a91da04902b5d075) |
| #23 | 15 | 14.8335 | 45 days (2027-01-19) | `IT` | 2 automotive and parts | [0x9e09e121…](https://testnet.snowtrace.io/tx/0x9e09e121e7e972096675cdc00b1935d05a6c8fbd684663dc1b388c78ef45c023) | [0xbdd3f61b…](https://testnet.snowtrace.io/tx/0xbdd3f61bc0d71876a530b5e4bcba5ef32f3f1471d95653641f9316e33d96d80d) | [0x94a1ae63…](https://testnet.snowtrace.io/tx/0x94a1ae6317b482b9b5f5bbf0c5102f833464fc4b7d0d29512811b3849c74400f) |
| #24 | 18 | 17.7048 | 60 days (2027-02-03) | `GB` | 3 machinery | [0x0f45013a…](https://testnet.snowtrace.io/tx/0x0f45013abb9c3a5ad86341270351c2aab66fa98e0f4545426523102efc1a4499) | [0xbfa0e2f4…](https://testnet.snowtrace.io/tx/0xbfa0e2f455cbcf66827a39e7c19497db086430923c4499c2890b7b2faa823458) | [0xa52e2e1e…](https://testnet.snowtrace.io/tx/0xa52e2e1ec6726e8fc32cbb550ecaf8c7d3f99aef3f4f26106ddb1795cd64512b) |
| #25 | 12 | 11.754 | 75 days (2027-02-18) | `US` | 4 furniture | [0x84cddc8c…](https://testnet.snowtrace.io/tx/0x84cddc8c88c61bd9f72fb2662fe76d09a10a6443821e81c7c2937cd3a87076dd) | [0xfbf3c30c…](https://testnet.snowtrace.io/tx/0xfbf3c30c8c050ef6a3a9cd3fb94da3ae215216af0c902f8ce37a4c09ffb87632) | [0x83b4b0f7…](https://testnet.snowtrace.io/tx/0x83b4b0f7a1f24478ef230849f5afa7596080bf428558df0e14956e2fb07ad271) |
| #26 | 20 | 19.468 | 90 days (2027-03-05) | `NL` | 5 food and agriculture | [0x2cf31d52…](https://testnet.snowtrace.io/tx/0x2cf31d526029c525a06cc35df3d47503eb513cba01331b91a2a3fa21930d9ee0) | [0x1bc2fa1c…](https://testnet.snowtrace.io/tx/0x1bc2fa1c77ce24b451fde388985fa61c9aa169da27d5921686fa9d8dae7d7c3a) | [0xd78a52f1…](https://testnet.snowtrace.io/tx/0xd78a52f1116a02e2e6f2728b5c1e6504ec34efa7f3597b10a1cce950a125b7d0) |
| #27 | 16 | 15.4 | 120 days (2027-04-04) | `AE` | 7 steel and metals | [0xc02cd3c7…](https://testnet.snowtrace.io/tx/0xc02cd3c7763fe3f088b6fc2c39501449abd1cfb00cbb20b3c288f88b56d8ddb6) | [0x9b4bb4c9…](https://testnet.snowtrace.io/tx/0x9b4bb4c9fe5f908c1ceeecbca335cfc3b14717a2486558816ab8996ac93d595a) | [0x08a5884c…](https://testnet.snowtrace.io/tx/0x08a5884c12d01cc6e0a3767fa65fe3d828f85b1c0c06f9d8968adc495c4fbddd) |

### 3.3 Own Avalanche L1

<!-- Only if you claim the L1 bonus. Otherwise write "N/A: we run on C-Chain." -->

**We claim the L1 bonus for Peshin L1** (section 1). The product judges try (the site, and the contracts and transactions in sections 3.1 and 3.2) runs on Fuji C-Chain; the site does not use the L1.

Our Fuji subnet `25MmNYuRrajgj7W6azUnNVwRugwiZXu3Gijkj57YzCogVjLong` was converted to an Avalanche L1 on 5 Dec 2026; its validator became active at 09:22 UTC (12:22 Istanbul), per the P-Chain. It runs Subnet-EVM with chain ID 77551 and its own gas token, PSH. The transaction allowlist and the contract-deployer allowlist are on from genesis: only allowlisted addresses can send a transaction, and only the admin can deploy a contract. We deployed `InvoiceMarket` and `PeshinPool` (same source at commit `2826d19`) and a 6-decimal test dollar, `TestUSDC` (mock 10), and ran one full funding cycle. A new address that is not on the allowlist was refused by the node ("cannot issue transaction from non-allow listed address"). A refused transaction never reaches a block, so there is nothing to link; the transaction allowlist still gives that address no role (`readAllowList` returns 0).

| | |
|---|---|
| **Name / chain ID** | Peshin L1, chain ID 77551. Subnet `25MmNYuRrajgj7W6azUnNVwRugwiZXu3Gijkj57YzCogVjLong`, blockchain `27K8ZQTcaqdbYUUCA2aAWehm1hB9tBwq3MSUKUhfZWqoZrLChM` (P-Chain label "Slim Path ChainPeshin"), L1 conversion tx `28j7VKQzZaatdkmnGKciXbey2Eci6LcytjgJT5WLmEFLmSTEQY` |
| **RPC URL** | https://location-ranges-mortgages-larry.trycloudflare.com/ext/bc/27K8ZQTcaqdbYUUCA2aAWehm1hB9tBwq3MSUKUhfZWqoZrLChM/rpc (a temporary Cloudflare tunnel to the validator; the address changes if the tunnel restarts) |
| **Explorer** | [peshin-l1.tryethernal.com](https://peshin-l1.tryethernal.com) (Ethernal; indexes from block 19) |
| **Gas token, validators, allowlists** | Gas token PSH. One validator, `NodeID-74WZz6TYnrg5wZzQLRKd5S7UJBRCDwY5D` (AvalancheGo 1.15.3 with Subnet-EVM, in WSL on a team laptop). Transaction allowlist and contract-deployer allowlist on from genesis; the admin is the team's L1 owner key, and the demo buyer, participating institution and underwriter are enabled to send transactions |
| **Why not C-Chain** | Permission at the network level: on Peshin L1 only allowlisted addresses can send transactions and only the admin can deploy contracts, so the chain itself decides who may transact; on C-Chain that rule can only live inside our contracts. The gas token is our own (PSH), not AVAX. In the demo the team fills the allowlists by hand, with no KYC (mocks 4 and 10) |

**Contracts on Peshin L1** (deployed 5 Dec 2026, 09:44 UTC, blocks 20–22, by the team's L1 owner key). Same settings as on Fuji, read back on-chain: fee 1000 bps of the funder's yield, grace period 600 s.

| Contract | Purpose | Address | Deploy tx | Verified |
|---|---|---|---|---|
| `TestUSDC` | Test dollar for the L1 (6 decimals, symbol tUSDC, only the owner mints; mock 10) | [`0x2bF18220f7f449684dcC276b436bEd903056Bb14`](https://peshin-l1.tryethernal.com/address/0x2bF18220f7f449684dcC276b436bEd903056Bb14) | [`0xb91816c5…`](https://peshin-l1.tryethernal.com/tx/0xb91816c5cf8a37c9ecee8644f50c238385c611e5dbbd4134c97fb0c412226f9d) (block 20) | No |
| `InvoiceMarket` | The receivable market, on tUSDC | [`0x57934D1B7901d74710FE1bE6c88d811e54B09CB1`](https://peshin-l1.tryethernal.com/address/0x57934D1B7901d74710FE1bE6c88d811e54B09CB1) | [`0x37973bdc…`](https://peshin-l1.tryethernal.com/tx/0x37973bdc1decc0ac2911b3cf6a60c96af85495fef3898d15803b55eb02fd9d79) (block 21) | No |
| `PeshinPool` | The pool vault over that market | [`0x0684774a0230C5f0846Ab1D1C1268c744C50faF3`](https://peshin-l1.tryethernal.com/address/0x0684774a0230C5f0846Ab1D1C1268c744C50faF3) | [`0x9547359c…`](https://peshin-l1.tryethernal.com/tx/0x9547359c8183fede8f373cbf9b9be6d6fe6ebe2c1a57de4db1b35a524e61403d) (block 22) | No |

None of the three is source-verified on the explorer. We checked `InvoiceMarket` and `PeshinPool` another way: their deployed bytecode is identical to the verified Fuji contracts (section 3.1) once the token and market addresses set in the constructor are masked, and their source files are unchanged from the pool's commit `676547b` through `2826d19`. `TestUSDC` is a plain OpenZeppelin ERC-20 with an owner-only `mint`.

**The demo run on Peshin L1** (blocks 20–33, 5 Dec 2026, 09:44:42–09:45:08 UTC; every transaction succeeded). The pool's value went from 500 to 500.54 tUSDC (read on-chain at blocks 28 and 33): the pool paid 19.40 for a 20 tUSDC receivable and got back 20 minus the 0.06 fee.

| Block | Step | Transaction |
|---|---|---|
| 23 | Owner allowlists the pool as a funder on the market (`setFunderAllowed`) | [`0x691852ce…`](https://peshin-l1.tryethernal.com/tx/0x691852cef0cdae56489c82877482aec83fcbfc8aa89ed47891ebec6ec2570d3c) |
| 24 | Owner allowlists the participating institution on the pool (`setDepositorAllowed`) | [`0xd933022f…`](https://peshin-l1.tryethernal.com/tx/0xd933022fd14f9e8640cc131a95f57f24bed3e0a70bbd58033b3d445496ce4c46) |
| 25 | Owner mints 1,000 tUSDC to the participating institution | [`0xe9208f83…`](https://peshin-l1.tryethernal.com/tx/0xe9208f834536c8acbf2800b239fe92903ec89d1a21770a7caa9e09e939e0d3a6) |
| 26 | Owner mints 1,000 tUSDC to the buyer | [`0x1d729c2f…`](https://peshin-l1.tryethernal.com/tx/0x1d729c2f9a9bd1cc2ff0b7e80318167a26c54df404c5b61ad323257b3b8c4cbc) |
| 27 | Participating institution approves 500 tUSDC to the pool | [`0x411cc8cb…`](https://peshin-l1.tryethernal.com/tx/0x411cc8cb73ab5bc39f21b3ee5f655ffcfb526bf960b754a15aa19c64306be3af) |
| 28 | Participating institution deposits 500 tUSDC into the pool | [`0xba197f9b…`](https://peshin-l1.tryethernal.com/tx/0xba197f9b2fe518a5de5b952542ba160fc37cf665addd85ee802cc1cdd05f5d58) |
| 29 | Seller registers receivable #1 (face 20 tUSDC, 300 bps discount, due in one day) | [`0xd93b657e…`](https://peshin-l1.tryethernal.com/tx/0xd93b657e685acaaa1334ea715dc8c462e903192a8e6fb8cfe91a7e764c6f3b9b) |
| 30 | Buyer confirms receivable #1 | [`0xcebe5755…`](https://peshin-l1.tryethernal.com/tx/0xcebe5755d23cfbd74a2fba7056b83d103400382fd8250a668ed3e1cb564c39ff) |
| 31 | Underwriter funds receivable #1 from the pool (`fundInvoice`): 19.40 tUSDC to the seller | [`0xc93a266e…`](https://peshin-l1.tryethernal.com/tx/0xc93a266e183abfdfac61e839b42b7b75f6c6ac1395f8df63398d7273fe016805) |
| 32 | Buyer approves 20 tUSDC to the market | [`0xae36a0f1…`](https://peshin-l1.tryethernal.com/tx/0xae36a0f1e9a3ae557b9ddf538940c9950356404c7dc74c48a33f8188ddd3ab80) |
| 33 | Buyer repays receivable #1: 19.94 tUSDC to the pool, 0.06 tUSDC fee | [`0x3f318ea9…`](https://peshin-l1.tryethernal.com/tx/0x3f318ea9002ad70b4119b5343a615b547bfb81044e4841925530f13ea354bdba) |

**Limits:**

- **One validator, on a team laptop.** If the laptop sleeps, shuts down or loses its connection, the L1 stops and its RPC stops answering; it has to stay on through judging. In production the licensed parties would run the validators. The validator set is not managed through the validator manager contract (`initializeValidatorSet` was not run).
- **The RPC is a temporary Cloudflare tunnel** to that laptop. If the tunnel restarts, the address changes, and this section and `hackathon.json` must be updated.
- **Not verified on the explorer** (above), and the explorer starts at block 19, so an earlier test run (blocks 1–14) and the PSH transfer to the refused address (block 15) are visible over RPC only.
- **Not all of it is in this repository.** The L1's genesis file, the `TestUSDC` source and the deploy-and-demo script are in the team's working files, not here; `InvoiceMarket` and `PeshinPool` are this repository's source.
- **The dollar is a test token, and team keys play every role** (owner, seller, buyer, participating institution, underwriter; mock 10). No bridge: moving USDC from C-Chain to the L1 with Avalanche's Interchain Token Transfer (ICTT) is a next step, not built.

## 4. Built at the event

<!--
The project starts at kickoff (2 Dec 2026, 19:00 Istanbul). Code written
before kickoff and existing projects are not accepted; the oldest project
commit and every deployment must be after kickoff, and the judge tool checks.
An idea you had earlier is fine. Open-source libraries, frameworks and
starter kits are fine; list them. AI use is unlimited; say how you used it.
-->

- **First commit of the project:** 2026-12-03 20:55:22 +03:00 (Istanbul), 17:55:22 UTC: `3e82dbf`, "web: scaffold Next.js 16 app". The three earlier commits (30 Nov 2026) are the template's own, inherited through the fork.
- **Open-source libraries / starter kits:**
  - Starter: the [DeFi Hackathon template](https://github.com/Zireaelst/defi-hackathon-template) (this repo is a fork of it).
  - Contracts (vendored in `contracts/lib`): [OpenZeppelin Contracts](https://github.com/OpenZeppelin/openzeppelin-contracts) 5.7.0 (`IERC20`, `ERC20`, `ERC4626`, `SafeERC20`, `Math`, `ReentrancyGuard`, `Ownable`, `Ownable2Step`) and [forge-std](https://github.com/foundry-rs/forge-std) 1.17.0 (tests and scripts), built and tested with [Foundry](https://github.com/foundry-rs/foundry).
  - Web app (versions from `web/package-lock.json`): [Next.js](https://github.com/vercel/next.js) 16.5.0, scaffolded with `create-next-app`; [React](https://github.com/facebook/react) 19.3.1; [wagmi](https://github.com/wevm/wagmi) 3.7.12; [viem](https://github.com/wevm/viem) 2.58.8; [TanStack Query](https://github.com/TanStack/query) 5.108.4; [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) 4.3.3; TypeScript 5.9.3; ESLint 10.16.0 with `eslint-config-next` 16.5.0.
  - External service: the web app depends on Routescan's Etherscan-compatible log API (`https://api.routescan.io/v2/network/testnet/evm/43113/etherscan/api`, the backend of Snowtrace) to find the transaction of each receivable step for its timeline, because the public Fuji RPC limits `eth_getLogs` to 100 blocks. It also uses the public Fuji RPC and links to Snowtrace.
- **How you used AI:** Claude Code wrote the contracts, the tests and the web app under Emir Ceylan's direction. Claude Code also filled in this README and `hackathon.json` from the repo's files and on-chain records.

---

## 5. Problem

**Who benefits: the SME exporter.** Take a textile manufacturer in Denizli that sells to a buyer abroad on open-account terms that can stretch to 120 days: in 2023 the head of the Turkish Exporters Assembly (TİM) said export terms that used to be at most 60 days had reached 120 ([Ekonomi Gazetesi](https://www.ekonomigazetesi.com/sektor-haberleri/ihracatcinin-vadesi-uzadi-isletme-sermayesinde-risk-artti-17980), 2023). The goods leave first and the money arrives later. The risk in that receivable is really the foreign buyer's, but the exporter carries it and borrows against it at Turkish SME rates.

**Who we sell to: a licensed factoring company.** It checks the invoice and the customs and shipping documents, makes the funding decision, and funds the receivable itself or through the funders it works with. Our fee comes out of the funder's yield at repayment. That is our answer to "who uses this first". Factoring is a licensed activity in Turkey: factoring companies are licensed by the banking regulator (BDDK) under Law No. 6361 ([BDDK](https://www.bddk.org.tr/Mevzuat/Liste/49)).

**Market need.** Turkey's goods exports in 2025 were USD 273.4 billion, a record ([Ministry of Trade via DHA](https://www.dha.com.tr/ekonomi/bakan-bolat-2025te-ihracatimiz-273-milyar-434-milyon-dolara-ulasarak-yeni-bir-rekora-imza-atmistir-2793890), 8 Jan 2026). About two thirds of exports are shipped cash against goods (*mal mukabili*: the goods go first and the money follows), which is the open-account case above: 67% according to TÜİK data compiled by [Ekonomi Gazetesi](https://www.ekonomigazetesi.com/ekonomi/ihracatci-acik-hesap-ithalatci-pesin-calisti-81658) (June 2026).

**Why today's options fall short.** The exporter's receivable is a claim on a buyer abroad, but the money to carry it comes from the exporter's own borrowing at home. Few funders can price that foreign buyer's risk directly.

## 6. Solution

We built a pool through which one licensed factoring company funds receivables with the money of the institutions it names (`PeshinPool`, section 3.1), the receivable market contract it funds through (`InvoiceMarket`, section 3.1), both on Avalanche, and a web app for the roles. The path through the deployed contracts:

1. **The exporter (seller) registers the receivable:** a hash of the invoice, the foreign buyer's address, the face amount in USDC, the due date and the discount. No money moves.
2. **The buyer confirms the debt on-chain.** Nothing can be funded before this.
3. **An allowlisted funder pays the discounted amount in USDC.** The funder is either a single wallet or `PeshinPool`, whose underwriter funds the receivable from the participating institutions' pooled USDC within caps the pool contract enforces. The money goes to the exporter in the same transaction; the market contract never holds it.
4. **At the due date the buyer pays the face amount.** The contract sends it to the funder minus our fee. The fee is 10% of the funder's yield, comes out of that yield at repayment, and goes to a separate wallet.
5. **If the due date plus the grace period passes unpaid,** anyone can mark the receivable defaulted. The buyer can still pay late, or the exporter can pay it back itself (recourse); either way the funder is paid as in step 4.

**What is on-chain and what is off-chain** (the production design):

| Step | Where |
|---|---|
| Checking the invoice and the customs/shipping documents | Off-chain, licensed factoring company |
| Payment to the exporter | Off-chain, bank transfer from the factoring company |
| Collection from the buyer | Off-chain |
| Capital, funding rules, repayment order, sharing of losses | **On-chain** |

On-chain sharing of losses is the pool's job: a receivable the pool funded that is still unpaid at its due date plus the grace period lowers the share price for every participating institution, and a later repayment by the buyer or the exporter raises it again. On Fuji this happened with real transactions (section 3.2, receivable #6): one share fell from 1.001079 to 0.962280 USDC for every participating institution, and the exporter's recourse payment brought it back to 1.002159 USDC. With a single funder, that funder bears the whole loss.

**How the pool is meant to run:** funded risk participation behind one licensed factoring company. The factoring company is the underwriter: it takes on buyer-confirmed receivables, collects them, and is the only party that can fund from the pool. The institutions it names, which we call participating institutions, put USDC into the pool and share collections and losses by their shares; the caps are fixed in the contract and nobody can change them. We don't manage anyone's money. We provide the vault; a licensed company runs it for its own approved funders. The limits: in the demo, team test keys hold these roles (one owns the pool and appointed the underwriter, another is the underwriter, and the only participating institution is the team's demo funder wallet; mocks 4 and 8 in section 13), and whether a Turkish factoring company may take part in such a pool as a participating institution is to be confirmed with one; we have not confirmed it.

In the demo, steps 3 and 4 move test USDC directly to the exporter and from the buyer, and the team plays the buyer. Those are mocks 2, 3 and 7 in section 13. How the factoring company's bank payout and the off-chain collection would be reflected on-chain is not built yet (section 13, known limitations).

**Marketplace:** a `/marketplace` page where licensed factoring companies find receivables that the exporter or the buyer chose to list in `ListingRegistry` (section 3.1). It shows the open listings (waiting for the buyer's confirmation, or confirmed and not yet funded) with face amount, term, discount and implied annual rate, buyer country, sector and status, with filters and sorting, and a fund panel for wallets on the funder allowlist. The exporter or the buyer lists or removes a receivable from its invoice page. The same rows are available as read-only JSON at `GET /api/marketplace` on the web app (no key; query parameters `country`, `sector`, `minAmount`, `maxAmount`, `minTerm`, `maxTerm`, `status`, `sort`, `order`; read from the chain on request, cached for 15 seconds, rate-limited). A listing is a discovery flag only: it restricts no funding and hides nothing, because the chain is public. Country and sector are self-declared and unverified, and the listings on Fuji are team samples (mock 9). Everything marketplace-related in the web app sits behind one setting, `NEXT_PUBLIC_LISTINGS_ADDRESS`: unset, the page and the endpoint answer 404 and the site has no marketplace link, listing controls, mock 9 or sample labels.

**Read-only data access for a funder's own AI tool:** the same public data is also served over the Model Context Protocol at `/api/mcp`, so a funder's analyst can query it from an AI tool of their own instead of asking us for a spreadsheet. Four read-only tools: `list_receivables` (the marketplace's filters), `get_receivable` (one receivable with its on-chain history), `pool_summary` and `portfolio_stats` (totals, weighted averages, and breakdowns by country, sector, status and buyer). Every answer names the block it was read at, the contracts, receivable ids and transaction hashes, and repeats the caveats (test USDC, self-declared labels, team samples). What it cannot do: it sends no transactions and has no wallet or key; it serves only public testnet data, the same anyone can read from the chain; and it has no login and no per-institution access, so every caller sees the same data (in production, identity and scope would be checked on the server for each institution). It is a data interface, not an agent: it calls no model and acts on nothing. No institution uses it or has agreed to; only the team has tested it. It answers 404 unless `NEXT_PUBLIC_LISTINGS_ADDRESS` is set and `MCP_ENABLED=1`. Details: [web/MCP.md](web/MCP.md).

**What makes it different:**

- **More funders who can price the buyer's risk directly.** The receivable is really a claim on the foreign buyer; allowlisted dollar funders can fund it as such, instead of the exporter carrying it on its own balance sheet at home.
- **The funding rules are enforced by the contract, not promised.** There is no funding before the buyer confirms, the funder's money goes straight to the exporter, repayment goes straight to the funder, the fee is fixed at funding and comes only out of yield, never principal, and every status change is public and verifiable.

We don't claim the invoice registry as new. Turkish factoring rules already require an invoice to be registered and checked for duplicates in a central invoice register (MFKS, run by the Association of Financial Institutions) before it is funded ([regulation](https://alomaliye.com/2015/02/04/faktoring-islemlerinde-uygulanacak-usul-ve-esaslar-hakkinda-yonetmelik/)), so our per-seller duplicate check is hygiene, not the pitch.

**Business model:** our fee is **10% of the funder's yield** (the discount). It comes out of the funder's yield at repayment: the contract sends the fee to a separate fee wallet and the rest of the repayment to the funder. Neither the exporter nor the buyer pays a separate fee. As a share of face value:

- **On-chain demo, single funder (section 3.2, receivable #1):** face 100 USDC, 3% discount. The funder paid 97 and got back 99.7; the fee wallet received 0.3, which is 0.3% of face.
- **On-chain demo, pool (section 3.2, receivables #5 and #6):** face 20 USDC each, 3% discount. Each time the pool paid 19.4 and got back 19.94, and the fee wallet received 0.06.
- **In general:** our fee as a share of face value is 10% × the annual discount rate × days ÷ 365. We have not found a published market rate for discounting Turkish dollar export receivables, so we give no worked figure here; for reference, the USD base rate (30-day average SOFR) was 3.94% on 4 Dec 2026 ([FRED](https://fred.stlouisfed.org/series/SOFR30DAYAVG)).

No repayment, no fee: on a receivable that is never repaid we earn nothing. A defaulted receivable that is repaid later, by the buyer or by the exporter as recourse, pays the fee as normal. The fee rate is set by the owner, capped at 20% of yield in the contract, and fixed into each receivable when it is funded.

## 7. Demo

<!-- Screenshots or GIFs of the real product. Put the files in docs/assets/. -->

Screenshots of the web app reading the live Fuji contracts, taken on 2026-12-04 (files in [`web/screenshots/`](web/screenshots/)).

**Home:** the one-wallet path, "Watch a live run", what runs on-chain and what runs off-chain, and the mocks (eight in this screenshot, taken before the marketplace; the site now lists nine).

![Home page](web/screenshots/r-home.png)

**Pool page:** share price, pool value, idle cash, the receivables the pool funded (#5 and #6), and the deposit form, here for a wallet that is not an approved participating institution.

![Pool page](web/screenshots/r-pool.png)

**Exporter page:** register a receivable (amount, discount presets with the term and the annual rate, due date, buyer or "Use demo buyer", invoice file or number) and the exporter's own receivables.

![Exporter page](web/screenshots/r-seller.png)

**Invoice page:** receivable #10, run end to end by "Watch a live run": what the exporter receives, the cost to the exporter as an annual rate, the funder's net profit after our fee (10% of the funder's yield), and the history, where the steps signed by the team's demo wallets are tagged as simulated and each step links to its Fuji transaction.

![Invoice page for receivable #10](web/screenshots/r-invoice10.png)

**Funder page:** a wallet that is not on the funder allowlist is told it can't fund; the contract rejects it.

![Funder page](web/screenshots/r-funder.png)

**Marketplace page:** taken on 2026-12-05 on a local build with the marketplace switched on, reading the live Fuji contracts (so the data-access examples show `localhost`). Six open listings, the team samples #22 to #27 (section 3.2), each tagged "Team sample", with the filters and the read-only data endpoint.

![Marketplace page](web/screenshots/marketplace-desktop.png)

**Funding from the marketplace:** connected as the team's demo funder, with receivable #26 selected: the funder pays 19.47 USDC today, the buyer pays 20.00 at maturity, our fee is 0.05 and the funder's net profit is 0.48 USDC (10.09% a year).

![Marketplace with receivable #26 selected by the demo funder](web/screenshots/marketplace-funder-selected.png)

Also from the marketplace: the page [filtered and sorted](web/screenshots/marketplace-filtered.png) (amount from 15, term up to 80 days, by amount: 3 of 6 listings), the [invoice page for #22](web/screenshots/marketplace-invoice-listed.png) with its listing card, and the page [on a phone](web/screenshots/marketplace-mobile.png).

Also in that folder: the [home page on a phone](web/screenshots/r-home-mobile.png), the [live-run card](web/screenshots/live-run.png) after receivable #10, and the exporter, buyer, funder and pool pages with no wallet connected ([exporter](web/screenshots/r-seller-nowallet.png), [buyer](web/screenshots/r-buyer-nowallet.png), [funder](web/screenshots/r-funder-nowallet.png), [pool](web/screenshots/r-pool-nowallet.png)). Earlier screenshots, taken before the restyle: the invoice page after the [one-wallet path (#7)](web/screenshots/detail-one-wallet-7.png) and the [three-wallet path (#9)](web/screenshots/detail.png), the [no-gas panel](web/screenshots/no-gas-panel.png), and the pool page for an [approved participating institution](web/screenshots/pool-depositor.png).

**How to try it** (one wallet, about two minutes; the team's demo wallets play the buyer and the funder):

1. Open [peshin-xi.vercel.app](https://peshin-xi.vercel.app) and connect a browser wallet on Avalanche Fuji. You only need a little test AVAX for gas, no USDC: get it from the [hackathon faucet](https://hackathon.4visiontalks.com/test#faucet).
2. As the exporter, register an invoice with the demo buyer as the buyer, for an amount up to the demo cap (20 USDC). You see the new receivable as `Registered`.
3. On the invoice's page, trigger the simulated steps in order: the buyer's confirmation, the funding, the buyer's payment. You see the status move to `Confirmed`, `Funded` and `Repaid`, each step with a link to its Fuji transaction on Snowtrace.
4. Check the result: your wallet received the discounted amount in test USDC when the receivable was funded, the funder got the face amount minus the fee, and the fee went to the fee wallet.

Each simulated step is a real Fuji transaction signed by a team-run wallet (mocks 2 and 5 in section 13). No private keys or secrets are needed to try it.

## 8. Architecture

<!--
Edit the diagram below (GitHub renders Mermaid). Show the real components
and the real data flow: frontend, wallet, contracts, oracles, backend or
indexer, AI model calls, other protocols.
-->

```mermaid
flowchart LR
    User(["User: seller, buyer, funder or participating institution"]) --> Web["Web app (Next.js)"]
    Web --> Wallet["Browser wallet (injected)"]
    Wallet -->|register, confirm, approve, fund, repay| Market[("InvoiceMarket on Fuji")]
    Wallet -->|deposit, withdraw| Pool[("PeshinPool vault on Fuji")]
    Underwriter(["Underwriter (team account, scripts)"]) -->|fundInvoice| Pool
    Pool -->|fund, as an allowlisted funder| Market
    Web -->|reads over the Fuji RPC| Market
    Web -->|reads over the Fuji RPC| Pool
    Web -->|one-wallet path and live run| Api["/api/demo route handlers (server)"]
    Api -->|team demo seller, buyer and funder wallets| Market
    Market -->|transferFrom between the parties| USDC[("Test USDC, hackathon DEX token")]
    Web -->|event logs for the timeline| Routescan["Routescan log API"]
    Wallet -->|publish, unpublish| Registry[("ListingRegistry on Fuji")]
    Web -->|reads listings over the Fuji RPC| Registry
    Web -->|JSON for funders| MarketApi["/api/marketplace route handler (server, read-only)"]
    MarketApi -->|reads| Registry
    MarketApi -->|reads| Market
    Client(["A funder's own MCP client (not part of Peshin)"]) -->|MCP over HTTP, read-only| McpApi["/api/mcp route handler (server, read-only)"]
    McpApi -->|reads| Registry
    McpApi -->|reads| Market
    McpApi -->|reads| Pool
    McpApi -->|event logs for history| Routescan
```

There is no oracle and no indexer of our own.

**Components**

| Component | Responsibility | Tech |
|---|---|---|
| `InvoiceMarket` (`contracts/src/InvoiceMarket.sol`) | Receivable state machine; moves USDC directly between the parties on `fund` and `repay` and never holds it; funder allowlist; fee | Solidity 0.8.28, Foundry, OpenZeppelin Contracts 5.7.0 |
| `PeshinPool` (`contracts/src/PeshinPool.sol`) | ERC-4626 vault: allowlisted participating institutions deposit and withdraw USDC for shares; the underwriter funds buyer-confirmed receivables on `InvoiceMarket` from idle cash, within the caps; the pool's value (NAV) is its USDC plus the cost of the receivables it funded that are still `Funded` and not past due date plus grace. Withdrawals are capped at idle cash. To the market it is one more allowlisted funder | Solidity 0.8.28, OpenZeppelin `ERC4626` |
| `ListingRegistry` (`contracts/src/ListingRegistry.sol`) | Marketplace listings: the seller or the buyer of a `Registered` or `Confirmed` receivable can list it with two self-declared labels (buyer country as two uppercase letters, a sector code from 1 to 9) and either can remove the listing. Holds and moves no funds; `InvoiceMarket` never reads it, so listing restricts no funding, and not listing hides nothing. No owner, no admin function | Solidity 0.8.28 |
| Web app (`web/`) | English UI: home with the one-wallet path, a "Watch a live run" button and mocks 1 to 9 (section 13), exporter (seller) page (`/seller`), buyer page (`/buyer`), funder page (`/funder`), invoice page (`/invoice`), a pool page (`/pool`: NAV, share price, receivables funded, deposit and withdraw) that exists only when `NEXT_PUBLIC_POOL_ADDRESS` is set, and a marketplace page (`/marketplace`: open listings, filters, sorting, a fund panel) with list and remove controls on the invoice page, which exist only when `NEXT_PUBLIC_LISTINGS_ADDRESS` is set. Reads over the Fuji RPC; sends transactions from the user's wallet (exact USDC approval, then simulate, then send) | Next.js 16, React 19, wagmi 3, viem 2, TanStack Query 5, Tailwind CSS 4 |
| Demo route handlers (`web/src/app/api/demo`) | Server-side stand-ins for the foreign buyer and the funder in the one-wallet path: sign `confirm`, `fund` or `repay` with the team's demo wallets. For "Watch a live run", a demo seller wallet also signs `register`, so a visitor with no wallet can watch all the steps | Next.js route handlers, viem |
| Marketplace data route (`web/src/app/api/marketplace`) | `GET /api/marketplace`: the open listings as JSON, with the page's filters and sorting as query parameters. Read-only and keyless: reads the registry and the market on request, caches for 15 seconds, rate-limits per IP. Answers 404 when `NEXT_PUBLIC_LISTINGS_ADDRESS` is unset | Next.js route handler, viem |
| MCP data route (`web/src/app/api/mcp`) | `/api/mcp`: a read-only Model Context Protocol endpoint (Streamable HTTP, stateless) with four tools, `list_receivables`, `get_receivable`, `pool_summary` and `portfolio_stats`, over the same public data as `/api/marketplace` and `/pool`. Uses the marketplace's reader and its 15-second cache, pinned to one block per answer; every result carries provenance (block, contracts, receivable ids, transaction hashes) and caveats. No transactions, no wallet, no keys, no model calls; no login and no per-institution access. Rate-limited to 60 requests a minute per IP. Answers 404 unless `NEXT_PUBLIC_LISTINGS_ADDRESS` is set and `MCP_ENABLED=1` ([web/MCP.md](web/MCP.md)) | Next.js route handler, mcp-handler 2, `@modelcontextprotocol/server` 2, zod 4, viem |
| Timeline | Finds the transaction of each step of a receivable from its event logs | Routescan's Etherscan-compatible log API |
| Test USDC | The token the contract moves between the parties (not ours; mock 7 in section 13) | ERC-20 on Fuji, 6 decimals |

**Key flows:**

*Contract states.* A receivable moves `Registered → Confirmed → Funded → Repaid`:

1. `register`: the seller records the invoice hash, the buyer's address, the face amount, the due date and the discount. No funds move.
2. `confirm`: only the buyer, before the due date. No funds move.
3. `fund`: an allowlisted funder that is neither the seller nor the buyer, before the due date, pays `price = face − discount`, which goes straight to the seller in the same transaction.
4. `repay`: the buyer pays the face amount; `face − fee` goes to the funder and the fee to the fee recipient.

If a funded receivable is still unpaid at `dueDate + gracePeriod`, anyone can call `markDefaulted` (no funds move). A `Defaulted` receivable can still be repaid by the buyer, or by the seller (recourse); either way it ends `Repaid`. Receivables that are never confirmed or funded stay as they are after the due date; there is no cancel.

*Pool.* An allowlisted participating institution approves USDC to the pool and calls `deposit`, receiving shares at the current share price. The underwriter calls `fundInvoice(id)` on a receivable the buyer has confirmed; the pool checks the caps against its NAV and calls the market's `fund`, which moves the price from the pool straight to the seller. Funding swaps cash for a receivable at cost, so the share price does not move. When the buyer (or the seller, after a default) repays, the market sends `face − fee` to the pool, and the share price rises by the yield net of our fee. A receivable still `Funded` past `dueDate + gracePeriod` counts at zero, whether or not it has been marked defaulted. Participating institutions withdraw at the current share price, up to the pool's idle cash.

*Two demo paths in the web app.*

1. **Three wallet accounts.** The user plays all three roles with three accounts in one browser wallet, switching accounts between the seller, buyer and funder pages. The contract refuses self-confirmation and self-funding, so the roles must be different accounts. Every step is signed in the user's wallet and needs test AVAX and test USDC; the funding account must be on the funder allowlist.
2. **One wallet, simulated counterparties.** The user registers an invoice as the seller with the demo buyer's address, then, on the receivable's page, triggers the buyer's confirmation, the funding and the buyer's repayment one by one. `POST /api/demo/{confirm|fund|repay}` signs each step with the team's demo buyer or demo funder wallet (server-only keys). Each is a real Fuji transaction, tagged as simulated in the UI. The server acts only on receivables whose buyer is the demo buyer and whose face amount is within a cap (20 USDC by default), re-checks the status, due date and allowlist on-chain, approves the exact USDC amount, simulates before sending, rejects requests from other origins (requests without an Origin header are let through), and rate-limits per IP and globally.

**Design decisions:**

1. **The market never holds funds.** `InvoiceMarket`'s `fund` moves USDC from the funder straight to the exporter, and `repay` from the payer straight to the funder and the fee wallet, in the same transaction. The market has no balance to drain, nothing to sweep, no admin path to anyone's money, and one receivable's default cannot touch another funder's money. `PeshinPool` is the exception by design: it holds its participating institutions' USDC, and a default inside the pool lowers every participating institution's share price (design decision 4).
2. **Funding is allowlisted.** Only addresses the owner adds can call `fund`. Factoring is a licensed activity in Turkey, so in production the list would hold licensed factoring companies and the funders they work with. The owner can stop new funding or add a funder, but cannot move anyone's USDC, take a receivable away from its funder or block repayment; a funder removed later is still repaid, and every change emits an event.
3. **Seller recourse after a default.** Once a funded receivable passes its due date plus the grace period unpaid and is marked defaulted, the exporter can repay it itself, and the funder is paid exactly as if the buyer had paid. This mirrors recourse factoring. The contract offers the path, but cannot make the exporter use it.
4. **The pool is a separate contract on top of the unchanged market.** The market sees the pool as one more allowlisted funder, so the market's guarantees still hold for every receivable. Inside the pool: only allowlisted participating institutions can deposit or receive shares; only the underwriter can fund, and only receivables the buyer has confirmed on-chain; the caps (20% of NAV per receivable, 30% per buyer, 120 days) are fixed at deployment; receivables are valued at cost, yield is counted when the repayment arrives, and a receivable past its due date plus the grace period is written down to zero without waiting for anyone to mark it defaulted. The owner sets the underwriter and the participant allowlist, but neither the owner nor the underwriter can move participating institutions' USDC except by funding a receivable through the market.
5. **Marketplace listings are a separate contract with no funds.** `ListingRegistry` only records that the seller or buyer listed a receivable, with two labels they declare themselves. The market and the pool were not changed and never read it: the registry adds no condition to funding (the market's own rules decide who can fund, listed or not), and the chain is public whether or not a receivable is listed.

### 8.1 Security and risks

<!--
Technical Execution & Security is 25% of the score. For each risk: does it
apply, how is it handled, which test covers it. "N/A" plus a reason is a
valid answer; an empty row is not.
-->

| Risk | Applies? | How it is handled | Test |
|---|---|---|---|
| Reentrancy | Yes | **Market:** `nonReentrant` on `fund` and `repay`, the only market functions that move USDC. State is written before any transfer (checks-effects-interactions), and every transfer uses SafeERC20. Tested with a token that calls back into the market during `transferFrom`, including on the seller-recourse repay path. **Pool:** `fundInvoice`, deposits and withdrawals share one `nonReentrant` lock. During the market's `fund` call the receivable is already `Funded` while its price is still in the pool, so the pool's value briefly counts it twice; the lock stops a reentrant withdrawal in that window. The Fuji test USDC has no transfer hooks, so this cannot happen there, but it is tested with a token that calls back | `test_reentrancy_fundReenteringFundIsBlocked`, `test_reentrancy_fundReenteringSameIdIsBlocked`, `test_reentrancy_repayReenteringRepayIsBlocked`, `test_reentrancy_repayReenteringFundIsBlocked`, `test_reentrancy_recourseRepayReenteringRepayIsBlocked`, `test_reentrancy_duringFunding_isBlocked` |
| Oracle manipulation / stale prices | No | No price feed. Every amount is in USDC: the face and the discount are fixed when the receivable is registered, and the fee rate when it is funded; no DEX price is read anywhere | N/A |
| Liquidation / insolvency / bad debt | Yes | Buyer default is the core credit risk. There is no collateral and no liquidation. After `dueDate + gracePeriod` anyone can mark a funded receivable `Defaulted`; that moves no funds. The funder is still paid in full if the buyer repays late, or if the seller repays (recourse), which `repay` allows only once the receivable is `Defaulted`. If neither pays, the funder bears the loss: the contract cannot enforce recourse. **Single funder:** it bears the loss alone, and because the market holds no USDC, one default cannot affect other receivables. **Pool:** the loss is shared by every participating institution through the share price. A receivable the pool funded counts at zero once it is past `dueDate + gracePeriod`, even before anyone marks it defaulted, so no participating institution can leave at the old price while a default is pending; a late payment or recourse raises the share price again | `test_markDefaulted_byAnyoneAfterGrace`, `test_markDefaulted_revertsBeforeDueDate`, `test_markDefaulted_revertsInsideGrace`, `test_markDefaulted_revertsWhenNotFunded`, `test_markDefaulted_revertsWhenRepaidOrTwice`, `test_repay_afterDefault_stillPaysInvestor`, `test_recourse_sellerRepaysAfterDefault_funderPaidAsNormal`, `test_default_lowersSharePrice_evenBeforeMarked`, `test_unmarkedDefault_earlyExitGetsWrittenDownPrice`, `test_recourse_restoresSharePrice`, `test_lateBuyerRepayment_restoresSharePrice` |
| Access control (admin, upgrade, pause) | Yes, limited | No upgrade, pause or sweep, and no admin path to receivables or user funds. The owner (Ownable2Step) can set the fee (capped at 2000 bps of the funder's yield, never of principal, and fixed into each receivable when it is funded), set the fee recipient, and maintain the funder allowlist. Only the buyer can confirm; only the buyer can repay (plus the seller after a default); only allowlisted funders can fund; the seller and buyer can never fund their own receivable. **Pool:** the owner (Ownable2Step) sets the underwriter and the participant allowlist; there is no sweep, pause or upgrade, and neither the owner nor the underwriter can move participating institutions' USDC except by funding a receivable through the market. The market owner can remove the pool as a funder; that only stops new fundings, and repayments still reach the pool. **Demo shortcut:** one key is the market owner, the pool owner and the seller in the team's recorded demo transactions, and that owner appoints the underwriter, so the underwriter's separation from the owner is a role split, not an independent control (mock 8 in section 13) | `test_admin_setFeeBps_revertsAboveCapOrNonOwner`, `test_admin_setFeeRecipient_revertsOnZeroOrNonOwner`, `test_admin_ownershipIsTwoStep`, `test_admin_setFunderAllowed_revertsForNonOwnerOrZero`, `test_feeChangeAfterFunding_doesNotAffectFundedReceivable`, `test_confirm_revertsForSellerAndStranger`, `test_repay_revertsForStrangerSellerInvestor`, `test_fund_revertsForNonAllowlistedFunder`, `test_fund_revertsWhenSellerFundsOwnReceivable`, `test_fund_revertsWhenBuyerFundsOwnReceivable`, `test_admin_setUnderwriter`, `test_admin_setDepositorAllowed`, `test_admin_ownershipTwoStep`, `test_fundInvoice_revertsIfPoolDelistedOnMarket` |
| Decimals and rounding | Yes | USDC has 6 decimals (read on-chain); the contract works in base units and hardcodes no decimals. Both divisions round down: the discount in the seller's favour by under 1 base unit, the fee in the funder's favour. `faceAmount` is capped at 2^128−1. A fuzz test (1000 runs) checks that balances add up, the fee never exceeds the yield, and the funder never gets back less than it paid. **Pool:** OpenZeppelin's ERC-4626 rounds every conversion in the pool's favour; fuzz tests check that a deposit followed by a withdrawal never returns more than was put in, that a withdrawal never lowers another holder's value, and that the withdrawable maximum never exceeds idle cash | `test_feeMath_roundsDown`, `test_feeMath_dustFaceGivesZeroYieldAndZeroFee`, `test_feeMath_maxFeeNeverTouchesPrincipal`, `test_register_revertsOnHugeAmount`, `testFuzz_amountsDiscountAndFee`, `testFuzz_roundTrip_neverProfits`, `testFuzz_roundTrip_realisticLosesAtMostOneUnit`, `testFuzz_withdraw_roundsInVaultsFavour`, `testFuzz_maxRedeem_fitsIdle` |
| Front-running / MEV | Yes, partly handled | The duplicate check is per seller (`idOfHash[seller][invoiceHash]`), so copying a pending `register` from the mempool cannot block the real seller. A copy can still exist next to the real receivable, with the copier as seller; if the buyer confirms the copy and it gets funded, the funder's USDC goes to the copier. The buyer's confirm screen shows the full seller address with a warning to check it; that manual check is the only safeguard (commit-reveal is not built). Funding is first-come at a fixed price, so there is no price to sandwich | `test_register_copiedHashDoesNotBlockRealSeller`, `test_register_revertsOnDuplicateHash`, `test_fund_revertsBeforeConfirm`, `test_confirm_revertsForSellerAndStranger` |
| First-depositor / share inflation (vaults) | Yes (`PeshinPool`; the market has no shares) | `PeshinPool` is an OpenZeppelin ERC-4626 vault with `_decimalsOffset() = 6`, so shares have 12 decimals and an attacker would have to donate about a million times what they hope to take. Tested attack: the attacker deposits 1 base unit and donates 10,000 USDC before a 1,000 USDC deposit; the victim loses about 0.0045 USDC and the attacker loses about half the donation. A plain USDC donation only raises the share price for the holders at that moment. Deposits are also allowlisted | `test_firstDepositorInflation_isUneconomic`, `test_donation_onlyGiftsExistingHolders` |
| Fund-moving path: `fund` (funder → seller, `price` = face − discount) | Yes | Only from `Confirmed`, before `dueDate`, by an allowlisted funder that is neither the seller nor the buyer. Pulls exactly `price` with SafeERC20 straight to the seller; the market keeps nothing. Reverts as a whole on short allowance or balance | Success: `test_fund_paysSellerDirectly`, `test_fund_succeedsOnceAllowlisted`. Failure: `test_fund_revertsForNonAllowlistedFunder`, `test_fund_revertsAfterFunderRemoved`, `test_fund_revertsBeforeConfirm`, `test_fund_revertsTwice`, `test_fund_revertsWhenSellerFundsOwnReceivable`, `test_fund_revertsWhenBuyerFundsOwnReceivable`, `test_fund_allowlistedSellerOrBuyerStillCannotSelfFund`, `test_fund_revertsAtOrAfterDueDate`, `test_fund_revertsOnUnknownId`, `test_fund_revertsWithoutAllowance`, `test_fund_revertsWithoutBalance`, `test_reentrancy_fundReenteringFundIsBlocked`, `test_reentrancy_fundReenteringSameIdIsBlocked` |
| Fund-moving path: `repay` by the buyer (buyer → funder `face − fee`, fee recipient `fee`) | Yes | Only the buyer, only from `Funded` or `Defaulted`, once. Pulls `faceAmount` from the buyer; the fee rate is the one fixed at funding. A funder removed from the allowlist after funding is still repaid | Success: `test_repay_paysInvestorAndFee`, `test_repay_afterDefault_stillPaysInvestor`, `test_repay_withZeroFeeSkipsFeeTransfer`, `test_removedFunder_stillGetsRepaid`. Failure: `test_repay_revertsForStrangerSellerInvestor`, `test_repay_revertsWhenRegistered`, `test_repay_revertsWhenConfirmed`, `test_repay_revertsTwice`, `test_repay_revertsOnUnknownId`, `test_repay_revertsWithoutAllowance`, `test_reentrancy_repayReenteringRepayIsBlocked`, `test_reentrancy_repayReenteringFundIsBlocked` |
| Fund-moving path: `repay` by the seller after a default (recourse; seller → funder `face − fee`, fee recipient `fee`) | Yes | The seller can call `repay` only once the receivable is `Defaulted`; the funder is paid exactly as when the buyer repays | Success: `test_recourse_sellerRepaysAfterDefault_funderPaidAsNormal`. Failure: `test_recourse_sellerCannotRepayBeforeDefault`, `test_recourse_strangerAndFunderStillCannotRepayAfterDefault`, `test_recourse_sellerCannotRepayUnfundedReceivable`, `test_recourse_sellerWithoutAllowanceReverts`, `test_recourse_cannotRepayTwice`, `test_reentrancy_recourseRepayReenteringRepayIsBlocked` |
| Fund-moving path: pool `deposit` / `mint` (participating institution → pool) | Yes | Both the caller and the receiver of the shares must be on the participant allowlist; a removed participating institution cannot deposit. Shares are priced at the current NAV | Success: `test_deposit_mintsSharesAndCountsInNav`, `test_mint_works`. Failure: `test_deposit_revertsForNonAllowlistedCaller`, `test_deposit_revertsForNonAllowlistedReceiver`, `test_mint_revertsForNonAllowlistedReceiver`, `test_removedDepositor_canWithdrawButNotDeposit`, `test_reentrancy_duringFunding_isBlocked` |
| Fund-moving path: pool `withdraw` / `redeem` (pool → participating institution) | Yes | At the current share price, capped at the pool's idle USDC: money lent out cannot be withdrawn until it is repaid. First come, first served; there is no queue. A removed participating institution can still withdraw | Success: `test_withdraw_returnsAssets`, `test_redeem_allReturnsDeposit`, `test_removedDepositor_canWithdrawButNotDeposit`, `test_maxWithdraw_ownBalanceBelowIdle`. Failure: `test_withdraw_revertsBeyondIdle`, `test_redeem_revertsBeyondIdle` |
| Fund-moving path: pool `fundInvoice` (pool → seller, through the market's `fund`) | Yes | Only the underwriter, only for a receivable the buyer has confirmed, only from idle cash. Caps measured against NAV before funding: price at most 20% of NAV, everything funded for the same buyer (overdue receivables included) at most 30%, due date at most 120 days ahead, at most 20 receivables tracked. The caps are fixed at deployment and apply only when funding. The pool approves exactly the price, and the market pulls it straight to the seller. Funding does not change the share price | Success: `test_fundInvoice_paysSellerAndTracks`, `test_fundingBeforeWithdrawal_keepsSharePrice`. Failure: `test_fundInvoice_revertsForNonUnderwriter`, `test_fundInvoice_revertsIfNotConfirmed`, `test_fundInvoice_revertsIfAlreadyFunded`, `test_fundInvoice_tenorCap`, `test_fundInvoice_perInvoiceCap`, `test_fundInvoice_perBuyerCap`, `test_fundInvoice_buyerCapCountsOverdueButNotRepaid`, `test_fundInvoice_onlyFromIdleCash`, `test_fundInvoice_listFullThenPrunes`, `test_fundInvoice_revertsIfPoolDelistedOnMarket` |
| Fund-moving path: pool share `transfer` | Yes | Shares can only be transferred to allowlisted participating institutions, so they cannot route around the allowlist | `test_shareTransfer_onlyToAllowlisted` |
| Fund-moving path: repayment into the pool (buyer or seller → pool, through the market's `repay`) | Yes | No pool code runs: the market pays the pool like any funder, and the pool's value rises by the yield, net of our fee, when the USDC arrives. A receivable is counted either as a receivable or as cash, never both | `test_repayment_raisesSharePrice`, `test_lateBuyerRepayment_restoresSharePrice`, `test_recourse_restoresSharePrice`, `test_recourse_afterPrune_stillRestores`, `test_prune_keepsFundedEntries`, `testFuzz_navAccounting` |
| Pool valuation timing (accepted) | Yes | Receivables are valued at cost, and yield is counted only when the repayment arrives, because accrual would count income that a default can still take away. Two consequences we accept: a participating institution that joins just before a repayment shares yield earned over the whole term, and the recovery on a late repayment goes to whoever holds shares at that moment, not to those who left during the write-down. The participant allowlist is the only guard against timing deposits around these events. A third consequence: until a receivable is past due date plus grace it still counts at cost, so a participating institution that expects the default can redeem at full price from idle cash and leave the loss to the others; the allowlist is the only guard here too | `test_repayment_raisesSharePrice`, `test_recourse_restoresSharePrice`, `testFuzz_navAccounting` |
| Pool credit risk and underwriter judgement | Yes | The underwriter can only fund receivables the buyer has confirmed and that pass the caps, but it can still pick bad credits, and participating institutions bear those losses. The caps do not bound the underwriter itself: the buyer cap counts per address, there is no per-seller cap, and NAV does not fall when cash is lent out, so an underwriter using its own seller and buyer wallets could move all idle cash out in five fundings. Participating institutions trust the underwriter fully. It can also tie up cash by funding just before a withdrawal (no effect on the share price). Gap: once a buyer's receivable is marked `Defaulted`, it no longer counts towards that buyer's cap, so only the underwriter's judgement stops it funding the same buyer again. In production the underwriter would be a licensed credit team behind a multisig | `test_fundInvoice_revertsForNonUnderwriter`, `test_fundInvoice_revertsIfNotConfirmed`, `test_fundInvoice_perBuyerCap` |
| Marketplace listings (`ListingRegistry`) | Yes (disclosed) | **No funds:** the registry holds and moves no funds and has no payable function; `InvoiceMarket` never reads it, so it cannot change who funds, what is paid or to whom: the registry adds no condition to funding, listed or not. **Self-declared labels:** the buyer country and sector are typed in by whoever lists the receivable and checked by no one against the invoice, the documents or the buyer; the contract checks only the format (two uppercase letters, so a non-existent code such as `ZZ` passes, and a sector from 1 to 9). The open listings are team samples (mock 9). **Listing is not privacy:** every receivable is public on Fuji whether or not it is listed. **Who can label:** only the receivable's seller or buyer can list or remove it; a seller names the buyer address when registering, so that address can label it too. One listing per receivable: the other party cannot overwrite the labels but can remove the listing. **Unconfirmed listings:** a `Registered` receivable can be listed before the buyer confirms it, and anyone can register a receivable naming any buyer address and list it. Only the buyer's on-chain confirmation proves the debt, and only `Confirmed` receivables can be funded; the web app shows `Registered` listings as waiting for the buyer. **Stale listings:** only `Registered` or `Confirmed` receivables can be listed, but a listing stays after funding, repayment or default, and the registry never checks due dates, so a past-due receivable can stay listed or be listed. Readers must check the receivable's status and due date on the market; the web app shows only `Registered` or `Confirmed` receivables that are not past due. **Admin:** none (no owner, no upgrade, no pause; the market address is immutable) | `test_publish_doesNotAffectFunding`, `test_unlistedReceivable_canBeFunded`, `test_publish_revertsOnBadCountry`, `test_publish_revertsOnBadSector`, `testFuzz_publish_country`, `testFuzz_publish_validCountry`, `testFuzz_publish_sector`, `test_publish_revertsForStranger`, `test_publish_revertsForFunderAndOwner`, `testFuzz_publish_strangerAlwaysReverts`, `test_unpublish_revertsForStranger`, `test_publish_bothPartiesSameReceivable`, `test_unpublish_byBuyerOfSellersListing`, `test_publish_revertsWhenPublishedTwice`, `test_publish_revertsAfterFunded`, `test_publish_revertsWhenRepaid`, `test_publish_revertsWhenDefaulted`, `test_listingAfterFunded_staysAndCanBeUnpublished`, `test_publish_revertsForUnknownId`, `test_constructor_setsMarket`, `test_constructor_revertsOnZero`, `test_constructor_revertsOnEOA`, `test_publish_bySeller_registered`, `test_publish_byBuyer_confirmed` |

No other function moves funds: `register`, `confirm` and `markDefaulted` move nothing, the pool's `prune` only drops receivables that already count at zero, and the admin functions of the market and the pool cannot touch USDC. `ListingRegistry` has no admin function and no function that moves funds. More rows (funder-allowlist powers, fake invoices and seller–buyer collusion, allowance handling, the state machine, input validation, token assumptions, timestamps, the pool's regulatory position) are in [contracts/RISKS.md](contracts/RISKS.md). All 150 tests pass: 76 in `contracts/test/InvoiceMarket.t.sol`, 46 in `contracts/test/PeshinPool.t.sol` and 28 in `contracts/test/ListingRegistry.t.sol` (`forge test`; the registry's tests were run on 2026-12-05).

**Static analysis:** Slither 0.11.6 on `src/InvoiceMarket.sol` (2026-12-03): 5 results; 1 fixed (`unindexed-event-address` on `FeeRecipientUpdated`), 4 accepted (`timestamp` comparisons, which are deliberate). `forge lint` (Foundry 1.10.1): 6 warnings, no errors (4 timestamp comparisons, 2 false positives on functions that do emit events). `forge coverage`: 100% of lines, statements, branches and functions in `src/InvoiceMarket.sol`. Slither 0.11.6 on `src/PeshinPool.sol` (2026-12-04): no high or medium findings; accepted `unused-return` (the fee value from `quote` is not needed), `calls-loop` (at most 20 reads from the market) and `timestamp`. `forge coverage`: 100% of lines, statements, branches and functions in `src/PeshinPool.sol`. Slither 0.11.6 on `src/ListingRegistry.sol` (2026-12-05): no findings in it; `forge coverage`: 100% of its lines, statements, branches and functions. Details in [contracts/RISKS.md](contracts/RISKS.md).

## 9. Tech stack

| Layer | Technology | Why this choice |
|---|---|---|
| Contracts | Solidity 0.8.28, Foundry (forge 1.10.1), OpenZeppelin Contracts 5.7.0 (`SafeERC20`, `ReentrancyGuard`, `Ownable2Step`, `ERC4626`) | Audited building blocks for the parts that guard money (token transfers, reentrancy, two-step ownership, the vault's share accounting with its protection against first-depositor inflation) instead of our own; Foundry runs the unit, reentrancy and fuzz tests in Solidity. Compiled for the `cancun` EVM version because C-Chain and Fuji support Cancun, not Pectra (`contracts/foundry.toml`) |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, wagmi 3, viem 2, TanStack Query 5, Tailwind CSS 4 | One deployable app holds both the pages and the server-side demo routes. wagmi and viem give typed contract calls from the exported ABI and let each market call be simulated before the wallet signs it; TanStack Query caches and refreshes the on-chain reads |
| Backend / indexing | No backend of our own beyond Next.js route handlers (`/api/demo`, `/api/marketplace`, `/api/mcp`); Routescan's Etherscan-compatible log API for event history | The route handlers keep the demo wallets' keys on the server. The log API finds each step's transaction for the timeline, because the public Fuji RPC limits `eth_getLogs` to 100 blocks (`web/src/lib/config.ts`) |
| Oracles / data | None | No price is involved: every amount is in USDC, with the face and the discount fixed when the receivable is registered and the fee rate when it is funded, so there is nothing to price and no oracle to manipulate or go stale (`contracts/RISKS.md`) |
| AI / ML | None in the product. A read-only MCP endpoint lets a funder's own tool query the same public data. | The product makes no model calls. The MCP endpoint (section 6) only serves public data: it sends no transactions, has no private data and no per-institution access. AI was used to build it (section 4) |
| Blockchain | Avalanche C-Chain, Fuji testnet (chain 43113); the hackathon's Fuji test USDC; all three contracts' source verified on Routescan and Avalanche Builder Hub. Also Peshin L1 (Subnet-EVM, chain 77551), running the same market and pool (section 3.3) | C-Chain is EVM-compatible, so standard Solidity tooling and wallets work unchanged. Why Avalanche rather than another EVM chain: section 2 |

## 10. AI and agents

<!-- If your project has no AI component, write "N/A". -->

N/A: the product has no AI component. Neither the contract nor the web app calls a model. The read-only MCP endpoint (section 6) only serves public data to a tool a funder runs itself; it is not an agent and acts on nothing. (AI was used to build it; see section 4.)

## 11. Getting started

<!--
Never put real API keys, private keys, seed phrases or passwords anywhere in
this repo. Name the services someone needs an account for; they bring their own.
-->

**Prerequisites:** Node.js 20.9 or later (required by Next.js 16.5.0) and npm; [Foundry](https://github.com/foundry-rs/foundry) (the tests were run with forge 1.10.1); a browser wallet with Fuji test AVAX and test USDC from the hackathon faucet (https://hackathon.4visiontalks.com/test#faucet) or test AVAX from https://build.avax.network/console/primary-network/faucet.

```bash
git clone https://github.com/EmirC356/radyosu-defi
cd radyosu-defi

# contracts: OpenZeppelin and forge-std are vendored in contracts/lib, no install step
cd contracts
forge test

# web app
cd ../web
npm ci
cp .env.example .env.local   # then set NEXT_PUBLIC_MARKET_ADDRESS, and NEXT_PUBLIC_POOL_ADDRESS for /pool (section 3.1)
npm run dev
```

Nothing reads a `.env` in the repo root. The root `.env.example` lists every variable name, grouped by the file it goes in: `contracts/.env` (read by forge) or `web/.env.local` (read by Next.js). For the web app, `web/.env.example` is the template.

**Environment variables:** variable names and what they are for. Values stay in your own `.env`, which is never committed.

| Variable | Required | What it is for |
|---|---|---|
| `PRIVATE_KEY` | Only to deploy or run the demo scripts | `contracts/.env`. Fuji-only key of the deployer. `DemoFlow.s.sol`, `PoolDemoFlow.s.sol` and `DeployRegistry.s.sol` (the six sample receivables) also use it as the seller; for `DeployPool.s.sol` and `RotateUnderwriter.s.sol` it must be the market's and the pool's owner |
| `FUNDERS` | No | `contracts/.env`. Comma-separated funder addresses that `Deploy.s.sol` allowlists in the same run |
| `FEE_RECIPIENT` | No | `contracts/.env`. Fee wallet; defaults to the deployer |
| `OWNER` | No | `contracts/.env`. Contract owner; defaults to the deployer |
| `FEE_BPS` | No | `contracts/.env`. Fee in bps of the funder's yield; defaults to 1000 |
| `GRACE_PERIOD` | No | `contracts/.env`. Seconds after the due date before a receivable can be marked defaulted; defaults to 600 (demo value) |
| `USDC_ADDRESS` | No | `contracts/.env`. Token the market moves; defaults to the hackathon's Fuji test USDC |
| `MARKET_ADDRESS` | Only for the demo script | `contracts/.env`. Market that `DemoFlow.s.sol` runs a lifecycle against; `DeployPool.s.sol` builds the pool on it and `DeployRegistry.s.sol` the registry (both default to the live market) |
| `UNDERWRITER`, `POOL_UNDERWRITER_KEY` | Only to deploy the pool or run its demo | `contracts/.env`. The pool's underwriter: `DeployPool.s.sol` takes its address from `UNDERWRITER`, or derives it from `POOL_UNDERWRITER_KEY`; `PoolDemoFlow.s.sol` and `script/timing/pool-runs.mjs` sign `fundInvoice` with the key. Fuji-only test key |
| `POOL_DEPOSITORS` | No | `contracts/.env`. Comma-separated participating institution addresses that `DeployPool.s.sol` allowlists in the same run |
| `POOL_MAX_INVOICE_BPS`, `POOL_MAX_BUYER_BPS`, `POOL_MAX_TENOR` | No | `contracts/.env`. The pool's caps for `DeployPool.s.sol`: one receivable's price as a share of NAV (default 2000 bps), one buyer's total (default 3000 bps), longest time to the due date in seconds (default 120 days) |
| `POOL_ADDRESS` | Only for the pool scripts | `contracts/.env`. Pool that `PoolDemoFlow.s.sol` runs a lifecycle against and whose underwriter `RotateUnderwriter.s.sol` replaces (that script defaults to the live pool) |
| `POOL_DEPOSIT` | No | `contracts/.env`. USDC (base units) that `PoolDemoFlow.s.sol` deposits first; default 500 USDC, 0 skips the deposit |
| `POOL_UNDERWRITER_KEY_NEW` | Only to replace the underwriter | `contracts/.env`. Key of the new underwriter for `RotateUnderwriter.s.sol`; only its address is used |
| `DEMO_BUYER_KEY`, `DEMO_FUNDER_KEY` | No | In `contracts/.env`: the buyer and funder keys for `DemoFlow.s.sol`, and for `PoolDemoFlow.s.sol`, where the funder is the pool's participating institution; `DeployRegistry.s.sol` uses the buyer key to confirm the sample receivables. In `web/.env.local`: server-only keys of the team's demo buyer and demo funder wallets for the one-wallet demo path; empty turns that path off. Fresh Fuji-only test wallets; the funder must be allowlisted |
| `DEMO_FACE`, `DEMO_DISCOUNT_BPS` | No | `contracts/.env`. Face amount (base units) and discount (default 300 bps) for `DemoFlow.s.sol` (default face 100 USDC) and `PoolDemoFlow.s.sol` (default face 20 USDC) |
| `NEXT_PUBLIC_MARKET_ADDRESS` | Yes, for the web app | `web/.env.local`. Market address (section 3.1); empty makes the UI say the contract is not deployed |
| `NEXT_PUBLIC_POOL_ADDRESS` | No | `web/.env.local`. `PeshinPool` address (section 3.1); unset, the `/pool` page and its link don't exist |
| `NEXT_PUBLIC_LISTINGS_ADDRESS` | No | `web/.env.local`. `ListingRegistry` address (section 3.1), the one switch for the marketplace; unset, `/marketplace` and `/api/marketplace` answer 404 and the site has no marketplace link, listing controls, mock 9 or sample labels |
| `NEXT_PUBLIC_MARKET_DEPLOY_BLOCK` | No | `web/.env.local`. Block the market was deployed in (section 3.1); the timeline's log query starts there |
| `NEXT_PUBLIC_FUJI_RPC_URL` | No | `web/.env.local`. RPC for browser reads; defaults to the public Fuji endpoint |
| `NEXT_PUBLIC_FUJI_RPC_FALLBACK_URL` | No | `web/.env.local`. Second RPC, used when the first fails; defaults to a second public Fuji endpoint, `none` turns it off |
| `DEMO_SELLER_KEY` | No | `web/.env.local`, server-only. Key of the demo seller wallet for "Watch a live run", where server wallets play all three roles; empty disables that button. A fresh Fuji-only test wallet, not the owner's key |
| `NEXT_PUBLIC_DEMO_BUYER` | No | `web/.env.local`. Fallback buyer address for the "demo buyer" button when the demo keys are not set |
| `DEMO_MAX_FACE_USDC` | No | `web/.env.local`, server-only. Largest face amount (USDC) the demo wallets act on; defaults to 20 |
| `FUJI_RPC_URL` | No | `web/.env.local`, server-only. RPC for the demo route handlers; defaults to the public Fuji endpoint |
| `FUJI_RPC_FALLBACK_URL` | No | `web/.env.local`, server-only. Second RPC for the demo route handlers, used when the first fails; `none` turns it off |
| `MCP_ENABLED` | No | `web/.env.local` or the host's environment, server-only, read on each request. `1` turns on the read-only MCP endpoint `/api/mcp` (section 6), which also needs `NEXT_PUBLIC_LISTINGS_ADDRESS`; unset or any other value, `/api/mcp` answers 404. Not a secret |

**Tests:** `cd contracts && forge test` runs 150 tests, 76 for `InvoiceMarket`, 46 for `PeshinPool` and 28 for `ListingRegistry` (unit tests, reentrancy tests with a malicious token, an inflation-attack test, and fuzz tests with 1000 runs), that cover every function that moves funds, on both the success and the failure path; see section 8.1. The web app's only automated tests cover the MCP endpoint's arithmetic and history order: `cd web && npm run test:mcp` runs 20.

## 12. Project structure

```text
.
├── contracts/                 Foundry project
│   ├── src/                   InvoiceMarket.sol, PeshinPool.sol, ListingRegistry.sol
│   ├── test/                  InvoiceMarket.t.sol, PeshinPool.t.sol, ListingRegistry.t.sol, mocks/ (MockUSDC, ReentrantToken)
│   ├── script/                Deploy.s.sol, DemoFlow.s.sol, DeployPool.s.sol, PoolDemoFlow.s.sol,
│   │                          RotateUnderwriter.s.sol, DeployRegistry.s.sol, timing/ (timed pool runs and their log)
│   ├── abi/                   exported ABIs (InvoiceMarket, PeshinPool, ListingRegistry) for the web app
│   ├── lib/                   vendored OpenZeppelin Contracts and forge-std
│   ├── broadcast/             forge records of the Fuji deploys and the first demo run
│   ├── DEPLOYMENT.md          deployment and demo-transaction record
│   ├── INTERFACE.md           contract interface for the frontend
│   └── RISKS.md               risk notes behind section 8.1
├── web/                       Next.js app
│   ├── src/app/               pages (/, /seller, /buyer, /funder, /invoice, /pool, /marketplace), api/demo, api/marketplace and api/mcp
│   ├── src/components/        UI components
│   ├── src/hooks/             transaction, receivable, pool and demo hooks
│   ├── src/lib/               chain config, ABI, receivable math, server-side demo logic, MCP tools
│   ├── src/i18n/              English strings
│   └── scripts/sync-abi.mjs   copies contracts/abi into the app
├── scripts/check-submission.mjs   the template's submission check
├── docs/                      the template's guide and examples
├── hackathon.json             facts for the jury and the judge tool
└── .env.example               every environment variable name, grouped by file
```

## 13. What works, what does not

<!-- We want a real, live product. Mock data only for a feature that cannot run live yet, and always declared here and in hackathon.json → mocked. Claiming mocked parts as real costs more than declaring them. -->

| Feature | Status | Notes |
|---|---|---|
| 1. Invoice and customs document checks | 🧪 Mocked | There are none. The contract stores the invoice hash it is given; nothing checks the invoice or the customs and shipping documents. In the production design a licensed factoring company does this off-chain (section 6) |
| 2. Buyer and collection | 🧪 Mocked | The team plays the foreign buyer, and with it whoever collects the payment: a team test wallet (or the user with a second wallet account) confirms the debt and repays. No real importer takes part |
| 3. Payout to the exporter | 🧪 Mocked | In the demo the exporter (seller) receives USDC. In reality the factoring company pays the exporter by bank transfer |
| 4. Funder and participant KYC | 🧪 Mocked | There is no real KYC for funders or for the pool's participating institutions. Both allowlists (the market's funders, the pool's participating institutions) are enforced on-chain, but the team fills them by hand |
| 5. Demo wallet limits | 🧪 Mocked | The 20 USDC cap on the team's demo wallets and the request limit are rules of the web server, not of the contract. The contract has no such cap. The limits are kept in memory per server instance and there is no total cap: anyone can register a receivable to the demo buyer and have the demo wallets confirm, fund and repay it, up to 20 USDC each time |
| 6. Grace period | 🧪 Mocked | The 10-minute (600 s) grace period after the due date is a demo value, so that a default can be shown on stage. In reality it would be days. It is immutable, so changing it means a new deployment |
| 7. USDC | 🧪 Mocked | The USDC is the hackathon's Fuji test USDC (`0x4B0a…562a`), not Circle's |
| 8. Shared admin key | 🧪 Mocked | In the demo one Fuji test key owns the market and the pool, appointed the pool's underwriter, and is the seller in the team's recorded demo transactions (section 3.2). The seller in the site's "Watch a live run" is a separate test wallet (`DEMO_SELLER_KEY`). So the split between owner and underwriter is a split of roles, not of control. In production these would be separate parties, each behind a multisig |
| 9. Marketplace listings | 🧪 Mocked | Country and sector are self-declared by whoever lists and are not verified; listings #22 to #27 are team samples (section 3.2). They also appear on the Funder page |
| 10. Peshin L1 | 🧪 Mocked | The dollar on Peshin L1 is a 6-decimal test token we deployed (tUSDC), not Circle's USDC; team test keys play every role there; its only validator is a team laptop behind a temporary Cloudflare tunnel; and the site runs on Fuji C-Chain, not on the L1 (section 3.3) |

Mock 10 is about Peshin L1, which the site does not use, so it is declared here and in `hackathon.json`. The web app lists mocks 1 to 9 on its home page and repeats each one on the screens where it applies (`web/src/components/Mocks.tsx`); mock 8 is shown on the home page only, and the deployment behind it is recorded in [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md). Mock 9 follows the marketplace setting (`NEXT_PUBLIC_LISTINGS_ADDRESS`) on the site; it stays declared here and in `hackathon.json` either way, because the sample receivables also appear on the Funder page.

**Known limitations:**

- **Copied invoices.** Anyone can register a copy of a receivable with themselves as the seller: the same hash, buyer and amount. The duplicate check is per seller, so the copy cannot block the real exporter, but it can sit next to the real one. If the buyer confirms the copy and a funder funds it, the funder's USDC goes to the copier. The only safeguard is the buyer checking the seller address the confirm screen shows; commit-reveal registration is not built.
- **Recourse can't be enforced on-chain.** If neither the buyer nor the exporter pays, the funder bears the loss; when the funder is the pool, every participating institution shares it through the share price. There is no collateral, insurance or liquidation.
- **Fake invoices and collusion.** The contract cannot detect a seller and buyer who collude on a fake invoice: the buyer's confirmation is the only proof the debt exists, and documents are not checked (mock 1). The contract limits the damage (no funding before confirmation, no self-funding, recourse), but stopping fake invoices is an off-chain check.
- **Duplicates are only checked per seller.** The same invoice gets different hashes depending on whether it is entered as an uploaded file or as an invoice number, and a seller with a second wallet can register it again. The contract is not connected to Turkey's central invoice register.
- **The off-chain steps are not connected.** The on-chain/off-chain table in section 6 is the production design. The deployed contract pays the exporter and collects from the buyer in USDC; reflecting a bank payout and an off-chain collection on-chain is not built.
- **Everything is public.** Amounts, addresses, due dates and statuses are visible on-chain, including who sells to whom. Not listing a receivable in `ListingRegistry` hides nothing; listing only adds two self-declared labels.
- **Admin is a single key.** In the demo one key owns the market and the pool (the registry has no owner) and is also the seller in the team's recorded demo transactions (mock 8); the site's live run uses a separate seller wallet. In production each owner would be a multisig.
- **Pool withdrawals wait for repayments.** A participating institution can withdraw only up to the pool's idle cash; money lent out comes back when receivables are repaid. Withdrawals are first come, first served, with no queue.
- **Pool valuation is at cost.** Yield is counted when a repayment arrives, not as it accrues, and a late recovery goes to whoever holds shares at that moment. Participating institutions who time their entry or exit around these events can gain at others' expense; the participant allowlist is the only guard.
- **The pool's buyer cap has a gap.** Once a buyer's receivable is marked defaulted, it no longer counts towards that buyer's 30% cap, so only the underwriter's judgement stops it funding the same buyer again.
- **Pooling raises a licensing question.** Which rules apply when one licensed factoring company runs a pool for the institutions it names, and whether a Turkish factoring company may take part as a participating institution, are open questions for a factoring company and for the legal opinion in the next steps; we make no claim either way. This has not been reviewed by a lawyer ([contracts/RISKS.md](contracts/RISKS.md), pool regulatory row).
- **The grace period is fixed at deployment** (600 s here, mock 6), so a production value means a new deployment.
- **Token assumptions.** The contracts are built for a standard ERC-20 such as USDC. A fee-on-transfer or blacklisting token would short-change or block a party. The hackathon's test USDC is neither: its verified source, read on 2026-12-04, is a plain solmate ERC-20 with no transfer hooks, fees, blocklist or pause ([contracts/RISKS.md](contracts/RISKS.md)).

**Next steps:** a small pilot with one licensed factoring company, funding a real export receivable with its own money as the single allowlisted funder (no pool); conversations with 10 exporters and 3 factoring companies; a legal opinion on the structure (crypto-asset payment rules, factoring licensing) before any pool with outside participating institutions (SPK).

**Roadmap:** invited-funder deals, in which one lead factoring company, as underwriter, offers a receivable it has checked to funders it invites by name. Not built.

**Our ask:** introductions to two export factoring teams. The first question we would put to them: in the last three months, how many deals did you have where you accepted the foreign buyer but could not fund the full amount because of your own limits?

## 14. Team

| Name | Role in this project | GitHub | Contact |
|---|---|---|---|
| Emir Ceylan | Team lead, smart contracts and web app | [EmirC356](https://github.com/EmirC356) | [lordark3567@gmail.com](mailto:lordark3567@gmail.com) |
| Ada Sarabil | Market research, business model, testing, deployment | [adasarabil](https://github.com/adasarabil) | [ada.sarabil@sabanciuniv.edu](mailto:ada.sarabil@sabanciuniv.edu) |
| Naz Zağlı | Brand and UI design, pitch deck, demo video | [nazzagli](https://github.com/nazzagli) | [naz.zagli@sabanciuniv.edu](mailto:naz.zagli@sabanciuniv.edu) |

**After the hackathon:** We are continuing: about 18 hours a week as a team, around our course schedules. First job: conversations for a pilot with one licensed factoring company.

## 15. Anything else

<!--
Free space. Anything the jury should know that did not fit above: user
interviews, research, market size, extra demos, lessons learned, answers to
the questions judges usually ask (HACKATHON.md, Procedure step 6). Use
whatever format you like, or delete the section.
-->

**Answers to the hardest questions we expect**

**1. If I remove the blockchain, what breaks?**
The rules stop being enforced by code: today the contract guarantees that nothing is funded before the buyer confirms, that money goes straight from the funder to the exporter and back, that our fee comes only out of yield, and, in the pool, that funding stays within the caps and losses are shared by a fixed rule, with every step public. Without it those become promises inside one company's database, while document checks, the bank payout and collection stay off-chain either way (section 6).

**2. A seller and a buyer collude on a fake invoice. What does your contract do?**
It cannot detect it: the buyer's confirmation looks real and the funder loses what it paid (with the pool, all participating institutions share that loss), although the contract limits the damage (no funding before confirmation, no self-funding by the seller or the buyer, and the seller stays liable through recourse). Catching fake invoices is the licensed factoring company's off-chain document check, which this demo does not do (mock 1).

**3. Crypto payments are banned and factoring is licensed. Who legally touches USDC?**
In the demo everyone does, and we declare it as a mock; in our production design the factoring company pays the exporter by bank transfer and collection happens off-chain, so the stablecoins stay on the funding side. The pool adds a further question: which rules apply when one licensed factoring company runs a pool for the institutions it names, and whether a Turkish factoring company may take part as a participating institution, is to be confirmed with a factoring company and in a legal opinion. Whether the structure is allowed under Turkish law, including the rules on crypto assets in payments and factoring licensing, needs legal review, which we have not had.

**4. Figopara already does this.**
Figopara turns Turkish businesses' e-invoices and cheques into cash and runs supplier-finance programmes through large buyers ([figopara.com](https://figopara.com/en), [supply chain finance](https://figopara.com/en/tedarikci-finansmani)); we found no public product of theirs for receivables owed by foreign buyers. We also see a company like Figopara as our customer profile, a finance company that could fund export receivables with outside dollar capital, and an introduction we would ask ScaleX for.

**5. Where does cheaper money come from? Eximbank already lends to exporters.**
We don't claim cheaper money or a lower rate: what we add is more funders who can price the foreign buyer's risk directly, with the funding rules enforced on-chain. Türk Eximbank is a large lender with close to 20,000 customers, 83% of them SMEs ([Bloomberg HT](https://www.bloomberght.com/turk-eximbank-tan-ihracatcilara-59-milyar-dolarlik-destek-hedefi-3786205), Aug 2026), while Turkey had 180,396 exporting firms in 2024 ([Ministry of Trade](https://ticaret.gov.tr/haberler/cumhuriyetin-102-yilinda-ihracatin-yuzyilina-ulastik)); we are not a replacement for it, but another route for exporters and funders who want to price a foreign buyer's risk directly.

**6. How do you charge?**
Today our fee is a share of the funder's yield (10% of it, section 6), and it is taken only when the receivable is repaid, by the buyer or, after a default, by the exporter under recourse: no repayment, no fee. In a pilot we would also test a flat success fee, because a share of the yield grows with the exporter's cost.

## 16. License

MIT, see [LICENSE](LICENSE).

---

<sub>Built at the DeFi Hackathon by 4Vision × Team1 Türkiye. Started from the DeFi Hackathon template, based on the <a href="https://github.com/Team1-Turkiye/hackathon-template">Team1 Türkiye hackathon template</a>.</sub>
