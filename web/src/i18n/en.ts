/**
 * Every piece of UI text, in English. The only strings file: components read `t` from "@/i18n".
 * Roles in the copy: Exporter (the seller), Buyer (the foreign importer), Funder (a licensed factoring company).
 */
const statusLabels: Record<number, string> = {
  0: "None",
  1: "Registered",
  2: "Buyer confirmed",
  3: "Funded",
  4: "Repaid",
  5: "Defaulted",
};

export const en = {
  locale: "en-US",

  app: {
    name: "Peshin",
    tagline: "Dollar funding for open-account export receivables, on Avalanche Fuji",
    testnet: "Avalanche Fuji testnet · the hackathon's test USDC, no real value",
  },

  nav: {
    home: "Home",
    seller: "Exporter",
    buyer: "Buyer",
    investor: "Funder",
    pool: "Pool",
  },

  wallet: {
    connect: "Connect wallet",
    connecting: "Connecting…",
    disconnect: "Disconnect",
    noWallet: "No browser wallet found.",
    noWalletHelp: "Install Core or MetaMask and reload the page.",
    connectFirst: "Connect your wallet to continue.",
    wrongNetwork: "Your wallet is on another network. Peshin runs only on the Avalanche Fuji testnet (chain 43113).",
    switchToFuji: "Switch to Fuji",
    switching: "Switching network…",
    switchFailed: "Could not switch. Pick Avalanche Fuji in your wallet.",
    balance: (amount: string) => `Balance: ${amount}`,
    needFunds: "Need test AVAX for gas or test USDC?",
    faucet: "Hackathon faucet",
  },

  /** Shown to a connected visitor whose wallet holds no test AVAX. */
  noGas: {
    title: "Your wallet has no test AVAX yet",
    body: "Every step you sign is a real transaction on the Fuji testnet, and each one costs a tiny amount of test AVAX for gas. Test AVAX is free and has no value.",
    need: [
      "Test AVAX for gas: about 0.05 is plenty for the whole demo.",
      "No USDC needed for the one-wallet path (the team's demo wallets move the test USDC). For the three-account path, the buyer and funder accounts also need test USDC.",
    ],
    how: "Open the faucet, paste your address, claim, then come back to this tab. This panel disappears by itself once the AVAX arrives (it checks every few seconds).",
    address: "Your address",
    copy: "Copy",
    copied: "Copied",
    open: "Open the faucet",
  },

  notDeployed: {
    title: "Contract not deployed yet",
    body: "The invoice market contract is not on Fuji yet. Once its address is set, this page shows live data. No sample or fake data is shown here.",
    hint: "For developers: set NEXT_PUBLIC_MARKET_ADDRESS in web/.env.local.",
  },

  /**
   * The seven mocks from PROJE.md, each shown where it applies. Wording is the team's: change it here only.
   * Labelled with `simulated.label` everywhere.
   */
  mocks: {
    invoiceCheck:
      "No invoice or customs-document check happens here. In production, a licensed factoring company checks the invoice and the shipping documents off-chain.",
    buyerPlayed:
      "The team plays the foreign buyer (and whoever collects from it): a team test wallet, or a second account of your own. In production, the importer confirms and pays.",
    usdcPayout:
      "In the demo the exporter receives test USDC on-chain. In production, the factoring company pays the exporter by bank transfer, off-chain.",
    kyc: "No real KYC for funders or pool depositors: the team fills the allowlists by hand.",
    serverRules: (cap: string) =>
      `The ${cap} cap and the request limit on the team's demo wallets are rules of this web server, not of the contract. The contract has no such cap.`,
    grace: (dur: string) => `The ${dur} grace period after the due date is a demo value. In production it would be days.`,
    testUsdc: "USDC here is the hackathon's Fuji test USDC, not Circle's USDC. It has no value.",
  },

  simulated: {
    label: "Simulated",
    demoStep:
      "Simulated: a team test wallet signs this step on the server. The transaction is real and visible on-chain; the counterparty is not a real company.",
  },

  /** Simulated counterparties: team test wallets that play the buyer and the funder for one-wallet visitors. */
  demo: {
    title: "Demo counterparties (simulated)",
    lead: "Trying it with one wallet? The team's test wallets play the buyer and the funder. Trigger each next step with the button below.",
    actions: {
      confirm: "Simulate buyer confirmation",
      fund: "Simulate funding",
      repay: "Simulate buyer payment",
    } as Record<string, string>,
    sending: "The team wallet is preparing the transaction (a USDC approval first, if needed)…",
    approveSent: "USDC spending approval",
    by: { buyer: "demo buyer", funder: "demo funder" } as Record<string, string>,
    tag: "simulated",
    buyerAddress: "Demo buyer address",
    cap: (cap: string) => `The demo buyer only handles invoices up to ${cap} (a web-server rule, not a contract rule).`,
    overCap: (cap: string) =>
      `The demo buyer only handles invoices up to ${cap} (a web-server rule; the contract itself would accept more). Lower the amount or enter another buyer address.`,
    unavailable: "The demo wallets are not available right now. You can do this step yourself with another account.",
    judgeTitle: "Try it with one wallet in 2 minutes",
    judgeSteps: [
      "Connect a wallet. A little test AVAX for gas is all you need; no USDC.",
      "On the Exporter page, click “Use the demo buyer” and register the invoice.",
      "On the invoice page, simulate the buyer's confirmation, the funding and the buyer's payment, in that order. Each step is a real Fuji transaction.",
    ],
    errors: {
      "not-configured": "The demo wallets are not set up on this server.",
      "not-deployed": "The contract is not deployed yet.",
      "bad-request": "Invalid request.",
      "forbidden-origin": "This request can only come from the app's own pages.",
      "rate-limited": "Too many demo requests (a web-server limit). Wait a moment and try again.",
      "not-found": "There is no invoice with this number.",
      "not-demo-buyer": "This invoice's buyer is not the demo buyer. The demo wallets only act on invoices addressed to it.",
      "over-cap": "The invoice amount is above the demo cap (a web-server rule, not a contract rule).",
      "wrong-status": "The invoice is not in the right state for this step (the page may be out of date).",
      "past-due": "A past-due invoice can't be confirmed or funded.",
      "self-funding": "The demo funder is a party to this invoice, so it can't fund it.",
      "funder-not-allowed": "The demo funder wallet is not on the contract's allowlist. The team has to add it.",
      "low-gas": "The demo wallet is out of test AVAX for gas. Tell the team; you can also do this step with your own accounts.",
      "low-usdc": "The demo wallet is out of test USDC. Tell the team; you can also do this step with your own accounts.",
      "would-revert": "The contract would reject this step, so nothing was sent.",
      "approve-failed": "The demo wallet's USDC approval failed.",
      busy: "The demo wallet is busy with another visitor's transaction. Try again in a few seconds.",
      rpc: "Could not reach the network or send the demo transaction. Try again.",
    } as Record<string, string>,
    retryIn: (sec: string) => `Try again in ${sec} s.`,
  },

  /** "Watch a live run": server wallets play all three roles for visitors with no wallet. */
  liveRun: {
    title: "No wallet? Watch a live run",
    lead: "Three team test wallets play the exporter, the buyer and the funder, and run the whole flow on Fuji while you watch. Every step is a real transaction with a link.",
    start: "Watch a live run",
    running: "Running…",
    disabled: "Not available on this server (the team's demo seller wallet is not set up).",
    steps: {
      register: "Exporter registers the invoice",
      confirm: "Buyer confirms",
      fund: "Funder funds; the exporter is paid",
      repay: "Buyer pays; the funder is repaid",
    } as Record<string, string>,
    done: (id: string) => `Done. Invoice #${id} went through every step.`,
    open: "Open the invoice",
  },

  status: statusLabels,

  home: {
    eyebrow: "For Turkish exporters selling on open account",
    title: "Export today. Get paid today.",
    pitch:
      "Peshin is on-chain dollar funding infrastructure for Turkish exporters' open-account export receivables: the exporter gets paid today, the funder earns the discount, and a smart contract enforces the rules.",
    why: "An exporter selling to a foreign buyer on 60 to 120-day terms carries what is really the buyer's risk, yet borrows against it at Turkish SME rates. Peshin lets more funders price that buyer's risk directly.",
    whereTitle: "What is on-chain, what is off-chain",
    whereCols: ["Step", "Where"],
    where: [
      ["Checking the invoice and the customs/shipping documents", "Off-chain, licensed factoring company"],
      ["Paying the exporter", "Off-chain, bank transfer from the factoring company"],
      ["Collecting from the buyer", "Off-chain"],
      ["Capital, funding rules, repayment order, loss sharing", "On-chain"],
    ] as [string, string][],
    flowTitle: "The flow on Fuji",
    steps: [
      { role: "Exporter", text: "Registers the receivable: invoice fingerprint, buyer, amount, due date, discount." },
      { role: "Buyer", text: "The foreign importer confirms the debt on-chain." },
      { role: "Funder", text: "An allowlisted funder pays the discounted amount in USDC; it reaches the exporter in the same transaction." },
      { role: "Buyer", text: "Pays the full amount at maturity; the contract repays the funder and keeps 10% of the funder's yield as the fee." },
    ],
    roles: "The three roles are three separate wallet accounts: the contract won't let an exporter confirm or fund its own invoice. To change role, switch accounts in your wallet; the page follows.",
    start: "Start as the exporter",
    needs: "Three-account path: a browser wallet with three accounts, some test AVAX and test USDC on Fuji.",
    mocksTitle: "What is simulated in this demo",
    stats: (n: number) => `${n} receivables registered on the contract`,
  },

  seller: {
    title: "Exporter: get paid for an export receivable",
    formTitle: "Register a receivable",
    amount: "Invoice amount (USDC)",
    dueDate: "Due date",
    dueHelp: "The invoice is due at 23:59 Istanbul time on this day.",
    buyer: "Buyer's wallet address (the foreign importer)",
    useDemoBuyer: "Use the demo buyer",
    buyerNotSelf: "The buyer can't be you: enter the address of another account in your wallet.",
    discount: "Discount to the funder (%)",
    discountHelp: (pct: string, price: string) => `The funder buys the receivable at a ${pct}% discount: you receive ${price} when it is funded.`,
    invoice: "Invoice",
    invoiceFile: "Choose a file (PDF, XML…)",
    invoiceNumber: "or invoice number",
    invoicePrivacy:
      "The file never leaves your browser: only its fingerprint (hash) goes on-chain. An invoice number is hashed together with your address.",
    hash: "Fingerprint",
    hashing: "Computing…",
    submit: "Register receivable",
    duplicate: (id: string) => `You already registered this invoice (Invoice #${id}).`,
    mine: "My receivables",
    empty: "You have no receivables yet.",
    recourse: (amount: string) => `Repay with recourse: ${amount}`,
    recourseInfo:
      "The buyer did not pay on time. Under recourse you can pay the amount yourself to settle the funder's claim; collecting from the buyer stays with you, off-chain.",
    registeredAs: (id: string) => `Invoice #${id} registered.`,
    errors: {
      amount: "Enter a valid amount.",
      dueDate: "The due date must be today or later.",
      buyer: "Enter a valid 0x… address.",
      discount: "The discount must be between 0.01 and 50.",
      invoice: "Choose a file or enter an invoice number.",
    },
  },

  buyer: {
    title: "Buyer (foreign importer)",
    toConfirm: "Invoices waiting for your confirmation",
    toConfirmEmpty: "Nothing to confirm.",
    toRepay: "Invoices you need to pay",
    toRepayEmpty: "Nothing to pay.",
    done: "Other invoices (waiting for funding, or closed)",
    doneEmpty: "None.",
    confirm: "Confirm invoice",
    checkSeller:
      "Before you confirm: is this really the address of the exporter that invoiced you? Someone else may have registered the same invoice in their name; if you confirm the wrong record, the funder's money goes to them.",
    sellerLabel: "Exporter who issued the invoice",
    pastDue: "Past due: it can no longer be confirmed or funded.",
    late: "Past due and defaulted. A late payment still reaches the funder.",
    repay: (amount: string) => `Pay ${amount}`,
  },

  investor: {
    title: "Funder: confirmed receivables to fund",
    partner: "The funder is a licensed factoring company that buys exporters' receivables at a discount.",
    notApproved:
      "This wallet is not an approved funder. Funding is open only to allowlisted factoring companies; the contract rejects other wallets.",
    notApprovedHint: "For the demo, the team adds funder wallets to the allowlist.",
    approved: "This wallet is an approved funder.",
    lead: "Receivables the buyer has confirmed. When you fund one, the exporter is paid at once; at maturity the buyer pays the full amount and the contract passes it to you.",
    available: "Receivables you can fund",
    empty: "No confirmed receivables to fund right now.",
    mine: "Receivables I funded",
    mineEmpty: "You haven't funded any receivables yet.",
    fund: (amount: string) => `Fund for ${amount}`,
    ownReceivable: "You are the exporter or the buyer on this invoice; switch to another account to fund it.",
    fee: (pct: string) => `Platform fee: ${pct}% of the funder's yield (taken at repayment)`,
    risk: "Testnet. If the buyer doesn't pay, the receivable defaults after the due date and grace period; there is no collateral or insurance in this demo.",
  },

  pool: {
    title: "Pool: funding from many depositors",
    lead: "PeshinPool is an ERC-4626 vault over the same test USDC. Allowlisted depositors put USDC in and get shares; an underwriter funds buyer-confirmed receivables from the pool's idle cash, within caps the contract enforces.",
    sharePrice: "Share price",
    sharePriceSub: "USDC per share",
    nav: "Net asset value (NAV)",
    navSub: "Idle cash plus the cost of receivables still funded and not past grace",
    idle: "Idle cash",
    idleSub: "Withdrawable or fundable now",
    supply: "Shares outstanding",
    caps: (inv: string, buyer: string, days: string) =>
      `Caps in the contract: one receivable ≤ ${inv} of NAV · one buyer ≤ ${buyer} of NAV · due within ${days} days.`,
    exposures: "Receivables the pool funded",
    exposuresEmpty: "The pool hasn't funded any receivables yet.",
    colId: "Invoice",
    colBuyer: "Buyer",
    colCost: "Cost",
    colValue: "Value in NAV",
    colStatus: "Status",
    explorer: "Pool contract on Snowtrace",
    you: "Your position",
    shares: "Your shares",
    worth: "Worth",
    maxWithdraw: "Withdrawable now",
    notDepositor: "Not an approved depositor",
    notDepositorBody:
      "Only allowlisted depositors can deposit into the pool or receive its shares; the contract rejects everyone else. For the demo the team fills this list (no real KYC).",
    depositor: "This wallet is an approved depositor.",
    deposit: "Deposit",
    withdraw: "Withdraw",
    amount: "Amount (USDC)",
    depositBtn: (a: string) => `Deposit ${a}`,
    withdrawBtn: (a: string) => `Withdraw ${a}`,
    max: "Max",
    overIdle: "More than the pool's idle cash or your balance.",
    limits:
      "Two limits of this pool contract: NAV does not accrue yield over time (it moves at repayment, and drops by the cost at due date plus grace if unpaid), and withdrawals are capped at idle cash.",
    connect: "Connect a wallet to deposit or withdraw.",
  },

  receivable: {
    title: (id: string) => `Invoice #${id}`,
    face: "Invoice amount",
    price: "Funding amount",
    discount: "Discount",
    terms: (days: number, annual: string) => `${days}-day term · implied ${annual}% a year`,
    termsHint:
      "Implied annual rate: discount ÷ funding amount, scaled to 365 days (simple, not compounded). It is the cost to the exporter; the funder's net return is after the platform fee.",
    due: "Due",
    daysLeft: (d: number) => (d >= 0 ? `${d} day${d === 1 ? "" : "s"} left` : `${-d} day${d === -1 ? "" : "s"} ago`),
    profit: "Funder's net profit",
    fee: "Platform fee",
    return: "Funder's net return",
    annual: "a year, after the fee",
    seller: "Exporter",
    buyer: "Buyer",
    investor: "Funder",
    hash: "Invoice fingerprint",
    details: "Details",
    you: "(you)",
    notFound: "There is no invoice with this number.",
    timeline: "History",
    steps: {
      Registered: "Exporter registered the receivable",
      Confirmed: "Buyer confirmed",
      Funded: "Funder paid; the amount went to the exporter",
      Repaid: "Buyer paid; passed on to the funder",
      RepaidRecourse: "Exporter paid under recourse; passed on to the funder",
      Defaulted: "Not paid on time: defaulted",
    } as Record<string, string>,
    paidBy: "Paid by",
    viewTx: "View transaction",
    txUnknown: "Transaction link not found",
    markDefaulted: "Mark as defaulted",
    graceInfo: (when: string) => `If unpaid, it can be marked as defaulted after ${when} (the grace period is a demo value).`,
    switchAccount: "This step belongs to another role: switch to that account in your wallet.",
    back: "Back",
    explorer: "Contract on Snowtrace",
  },

  tx: {
    approve: (amount: string) => `1/2 · Approve ${amount}`,
    action: "2/2 · Transaction",
    twoSteps: "Two steps: a USDC spending approval, then the transaction. Two wallet prompts will open.",
    checking: "Checking…",
    wallet: "Confirm in your wallet…",
    pending: "Sent, waiting for confirmation…",
    confirmed: "Confirmed",
    rejected: "You rejected it in your wallet. Nothing was sent.",
    reverted: "The transaction reverted on-chain. No funds moved.",
    wouldRevert: "This would fail, so it was not sent:",
    insufficient: (need: string, have: string) => `Not enough USDC: ${need} needed, you have ${have}.`,
    failed: "Something went wrong:",
    view: "View on Snowtrace",
    retry: "Try again",
    dismiss: "Close",
  },

  /** Messages for the contracts' custom errors (contracts/INTERFACE.md and the pool's). */
  contractErrors: {
    ZeroHash: "The invoice fingerprint is empty.",
    DuplicateHash: (id: string) => `You already registered this invoice (Invoice #${id}).`,
    ZeroAddress: "The buyer address can't be empty.",
    SellerIsBuyer: "The buyer can't be the exporter itself.",
    ZeroAmount: "The amount can't be zero.",
    AmountTooLarge: "The amount is too large.",
    InvalidDiscount: "The discount must be between 0.01% and 50%.",
    InvalidDueDate: "The due date must be in the future.",
    InvalidStatus: (s: string) => `The invoice is not in the right state for this (current state: ${statusLabels[Number(s)] ?? s}).`,
    NotBuyer: "Only the buyer can confirm this invoice.",
    FunderNotAllowed: "This wallet is not an approved funder.",
    NotAuthorizedRepayer: "Only the buyer can pay this invoice, or, after a default, the exporter (recourse).",
    SelfFunding: "The exporter or the buyer can't fund their own invoice.",
    PastDue: "A past-due invoice can't be confirmed or funded.",
    GracePeriodNotOver: "The grace period before a default is not over yet.",
    ERC20InsufficientAllowance: "The USDC spending approval is too low.",
    ERC20InsufficientBalance: "Not enough USDC.",
    DepositorNotAllowed: "This wallet is not an approved depositor.",
    ERC4626ExceededMaxDeposit: "This wallet is not an approved depositor.",
    ERC4626ExceededMaxMint: "This wallet is not an approved depositor.",
    ERC4626ExceededMaxWithdraw: "More than the pool's idle cash or your balance.",
    ERC4626ExceededMaxRedeem: "More than the pool's idle cash or your balance.",
  } as Record<string, string | ((arg: string) => string)>,

  common: {
    loading: "Loading…",
    error: "Could not read from the contract. Check the network connection and the contract address.",
    refresh: "Refresh",
    notFoundTitle: "Page not found",
    notFoundBody: "There is nothing at this address.",
    home: "Go home",
  },
};

export type Strings = typeof en;
