# Peshin

**PENDING-HUMAN: one sentence on what the project does and for whom.**

<!-- Optional: a logo or a hero screenshot. Put images in docs/assets/. -->
<!-- ![Screenshot](docs/assets/hero.png) -->

---

## 1. At a glance

<!-- The jury reads this table first. Every row is required unless it says optional. Use full URLs. -->

| | |
|---|---|
| **Event** | DeFi Hackathon · 4Vision × Team1 Türkiye · 2–5 Dec 2026 · Arkhaus İstanbul |
| **Challenge / track** | Payments & Stablecoins; Real-World Assets |
| **Short description** | PENDING-HUMAN: short description (the same text as the team-page description) |
| **Repository** | https://github.com/EmirC356/radyosu-defi |
| **Live demo** | PENDING-HUMAN: live demo URL |
| **Demo video** | PENDING-HUMAN: demo video link |
| **Pitch deck** | TODO: link with public access, or "N/A" (optional) |
| **Network** | Avalanche Fuji (43113) |
| **L1 bonus claimed** | No |
| **Tech stack** | Solidity 0.8.28, Foundry, OpenZeppelin Contracts 5.7.0, Next.js 16, React 19, wagmi 3, viem 2, TanStack Query 5, Tailwind CSS 4 |
| **Team** | Emir Ceylan, Ada, Naz ([Team](#14-team)) |
| **Status** | TODO: Working end to end / Partially working / Prototype with mocked parts |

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

**What Avalanche does in this product:** PENDING-HUMAN: why Avalanche

**What you would lose on another EVM chain:** PENDING-HUMAN: why Avalanche

| Partner | Product | What it does in your project | How central is it? |
|---|---|---|---|
| Avalanche | Fuji C-Chain (testnet) | Runs the `InvoiceMarket` contract. Every register, confirm, fund and repay is a Fuji transaction, and the web app reads receivable state from Fuji | Core (the project does not work without it) |
| Avalanche | Builder Hub contract verifier | `InvoiceMarket`'s source is verified through it (and on Routescan) | Minor |

**Bonus tasks attempted:** None.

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

Deployed in block 62042630 (2026-12-03 20:16:20 UTC). Settings, read back on-chain: token = the hackathon's Fuji test USDC `0x4B0a3494DfE605bEDD545c5c16e6282Ad79e562a` (6 decimals, not our contract), fee = 1000 bps of the funder's yield, fee recipient `0x11fA9dAA5832ac80Ac2c32cd403968f533a054A4`, grace period 600 s (a demo value, see section 13), one allowlisted demo funder ([allowlist tx](https://testnet.snowtrace.io/tx/0xf1d4fd5968971a3b608ee0ef8f7176b92635760cc06585becc696ac5ee25dd11)). Full record: [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md).

A first deployment of the same source, `0x5D67eF514E42A3F952B1d7A5A29059dB5e9c1284` (block 62041813), is superseded: its fee recipient was the deployer, and the app no longer uses it.

### 3.2 Transactions the demo shows

| What happens | Network | Explorer link |
|---|---|---|
| Seller registers receivable #1 (invoice `DEMO-1796329201`, face 100 USDC, 300 bps discount, due in 24 h) | Avalanche Fuji | [0x2c8d8821…74cfd2d0](https://testnet.snowtrace.io/tx/0x2c8d882197f2e186a3b553dc36cafbcb5cae7feb0fa03d7493a5719674cfd2d0) |
| Buyer confirms the debt on-chain | Avalanche Fuji | [0x39240bb4…e729e366](https://testnet.snowtrace.io/tx/0x39240bb4d93c5551949e1a4b53d6ad6fbc239d5e94644f37c5146b1de729e366) |
| Funder approves 97 USDC to the market | Avalanche Fuji | [0x1f19163d…cb214219](https://testnet.snowtrace.io/tx/0x1f19163d78d28c4cecae74bbd2c20cc963c0f3444717238c62b4a625cb214219) |
| Funder funds it: 97 USDC goes from the funder straight to the seller | Avalanche Fuji | [0xf1b93d2d…92c28a85](https://testnet.snowtrace.io/tx/0xf1b93d2d7a3586b113ed14f3017c8a5f71fdd8ce4a1bcbae4414988b92c28a85) |
| Buyer approves 100 USDC to the market | Avalanche Fuji | [0xfe906e27…0eea31a7](https://testnet.snowtrace.io/tx/0xfe906e275c02723521f4974a27ce847678e11bf4c0d9114da2f6c0d00eea31a7) |
| Buyer repays 100 USDC: 99.7 to the funder, 0.3 fee to the fee recipient | Avalanche Fuji | [0x1f9b9fde…17db41e4](https://testnet.snowtrace.io/tx/0x1f9b9fde0edb39c759931b8bbf3cbff1b64ebb4e6e5c778e71aeebe017db41e4) |

These six transactions are one full lifecycle, sent on 2026-12-03 between 20:20:10 and 20:20:22 UTC (blocks 62042767–62042778) by `contracts/script/DemoFlow.s.sol` with the team's Fuji test wallets (seller, demo buyer, demo funder). They were not sent through the web app. Checked on-chain afterwards: receivable #1 is `Repaid`, and the market holds 0 USDC. Details: [contracts/DEPLOYMENT.md](contracts/DEPLOYMENT.md).

### 3.3 Own Avalanche L1

<!-- Only if you claim the L1 bonus. Otherwise write "N/A: we run on C-Chain." -->

N/A: we run on C-Chain (the Fuji testnet).

| | |
|---|---|
| **Name / chain ID** | N/A |
| **RPC URL** | N/A |
| **Explorer** | N/A |
| **Gas token, validators, allowlists** | N/A |
| **Why not C-Chain** | N/A |

## 4. Built at the event

<!--
The project starts at kickoff (2 Dec 2026, 19:00 Istanbul). Code written
before kickoff and existing projects are not accepted; the oldest project
commit and every deployment must be after kickoff, and the judge tool checks.
An idea you had earlier is fine. Open-source libraries, frameworks and
starter kits are fine; list them. AI use is unlimited; say how you used it.
-->

- **First commit of the project:** TODO: date and time, with timezone (after kickoff)
- **Open-source libraries / starter kits:** TODO: name and link, e.g. OpenZeppelin, `forge init`, `create-next-app`. Or "None".
- **How you used AI:** TODO: which tools (e.g. Claude Code with the Avalanche MCP server, Cursor, Codex) and what for (contracts, tests, frontend, docs, debugging).

---

## 5. Problem

PENDING-HUMAN: problem and first user

PENDING-HUMAN: market need

## 6. Solution

TODO: What you built and how it solves the problem. Describe the user's path through the product step by step.

1. TODO: The user does …
2. TODO: The contract / system does …
3. TODO: The result is …

**What makes it different:** TODO: one or two points that set this apart from existing protocols.

**Business model:** PENDING-HUMAN: business model

## 7. Demo

<!-- Screenshots or GIFs of the real product. Put the files in docs/assets/. -->

TODO: Screenshots of the key screens.

<!-- ![Main screen](docs/assets/screenshot-1.png) -->

**How to try it:** TODO: "do X - see Y" steps a judge can finish in under two minutes, plus any test wallet, faucet link or sample input they need. Never put real secrets or private keys here.

## 8. Architecture

<!--
Edit the diagram below (GitHub renders Mermaid). Show the real components
and the real data flow: frontend, wallet, contracts, oracles, backend or
indexer, AI model calls, other protocols.
-->

```mermaid
flowchart LR
    User([User]) --> Frontend[TODO: Frontend]
    Frontend --> Wallet[TODO: Wallet]
    Wallet --> Contracts[(TODO: Contracts on Fuji / L1)]
    Contracts --> Oracle[TODO: Oracle / price feed]
    Frontend --> Backend[TODO: Backend / indexer, if any]
```

**Components**

| Component | Responsibility | Tech |
|---|---|---|
| TODO | TODO | TODO |

**Key flows:** TODO: walk through the most important transaction end to end, e.g. "When the user deposits, the vault reads the price from X, mints shares and …"

**Design decisions:** TODO: the two or three choices that shaped the system and why you made them.

### 8.1 Security and risks

<!--
Technical Execution & Security is 25% of the score. For each risk: does it
apply, how is it handled, which test covers it. "N/A" plus a reason is a
valid answer; an empty row is not.
-->

| Risk | Applies? | How it is handled | Test |
|---|---|---|---|
| Reentrancy | TODO | TODO | TODO |
| Oracle manipulation / stale prices | TODO | TODO | TODO |
| Liquidation / insolvency / bad debt | TODO | TODO | TODO |
| Access control (admin, upgrade, pause) | TODO | TODO | TODO |
| Decimals and rounding | TODO | TODO | TODO |
| Front-running / MEV | TODO | TODO | TODO |
| First-depositor / share inflation (vaults) | TODO | TODO | TODO |

**Static analysis:** TODO: e.g. `slither .` results, or "Not run".

## 9. Tech stack

| Layer | Technology | Why this choice |
|---|---|---|
| Contracts | TODO: e.g. Solidity, Foundry, OpenZeppelin | TODO |
| Frontend | TODO | TODO |
| Backend / indexing | TODO | TODO |
| Oracles / data | TODO | TODO |
| AI / ML | TODO: model, provider, framework, or "N/A" | TODO |
| Blockchain | TODO: network, language, tooling | TODO |

## 10. AI and agents

<!-- If your project has no AI component, write "N/A". -->

N/A: the product has no AI component. Neither the contract nor the web app calls a model. (AI was used to build it; see section 4.)

## 11. Getting started

<!--
Never put real API keys, private keys, seed phrases or passwords anywhere in
this repo. Name the services someone needs an account for; they bring their own.
-->

**Prerequisites:** TODO: runtimes and versions (e.g. Node.js 22+, Foundry), and a wallet with Fuji test AVAX from https://build.avax.network/console/primary-network/faucet.

```bash
git clone TODO: your repo URL
cd TODO: repo folder
cp .env.example .env   # then add your own keys
TODO: install command
TODO: run command
```

**Environment variables:** variable names and what they are for. Values stay in your own `.env`, which is never committed.

| Variable | Required | What it is for |
|---|---|---|
| `FUJI_RPC_URL` | Yes | Fuji RPC endpoint |
| `PRIVATE_KEY` | Only to deploy | Fuji-only deployer key |
| TODO | Yes / No | TODO |

**Tests:** TODO: how to run them and what they cover, e.g. `forge test` → every function that moves funds.

## 12. Project structure

```text
TODO: a short tree of the important folders and files, e.g.
.
├── contracts/      Solidity contracts, tests and deploy scripts
├── app/            frontend
├── hackathon.json  facts for the jury and the judge tool
└── docs/           diagrams and screenshots
```

## 13. What works, what does not

<!-- We want a real, live product. Mock data only for a feature that cannot run live yet, and always declared here and in hackathon.json → mocked. Claiming mocked parts as real costs more than declaring them. -->

| Feature | Status | Notes |
|---|---|---|
| TODO | ✅ Working / 🟡 Partial / 🧪 Mocked / ❌ Not started | TODO |

**Known limitations:** TODO

**Next steps:** PENDING-HUMAN: roadmap

## 14. Team

| Name | Role in this project | GitHub | Contact (X / LinkedIn) |
|---|---|---|---|
| TODO | TODO | TODO | TODO |

**After the hackathon:** PENDING-HUMAN: team commitment

## 15. Anything else

<!--
Free space. Anything the jury should know that did not fit above: user
interviews, research, market size, extra demos, lessons learned, answers to
the questions judges usually ask (HACKATHON.md, Procedure step 6). Use
whatever format you like, or delete the section.
-->

TODO: or delete this section.

## 16. License

MIT, see [LICENSE](LICENSE).

---

<sub>Built at the DeFi Hackathon by 4Vision × Team1 Türkiye. Started from the DeFi Hackathon template, based on the <a href="https://github.com/Team1-Turkiye/hackathon-template">Team1 Türkiye hackathon template</a>.</sub>
