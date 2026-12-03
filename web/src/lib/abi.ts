/**
 * Contract ABIs. The market ABI is generated from contracts/abi/InvoiceMarket.abi.json
 * (`npm run sync-abi`); behaviour is documented in contracts/INTERFACE.md.
 */
export { marketAbi } from "./marketAbi.generated";

export const erc20Abi = [
  {
    type: "function",
    name: "allowance",
    stateMutability: "view",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "approve",
    stateMutability: "nonpayable",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
] as const;

/** Lifecycle events of a receivable; each has the id as its first indexed argument. */
export const EVENT_NAMES = ["Registered", "Confirmed", "Funded", "Defaulted", "Repaid"] as const;
export type EventName = (typeof EVENT_NAMES)[number];
