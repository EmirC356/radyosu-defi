/**
 * Contract ABIs.
 *
 * ASSUMPTIONS (to check against contracts/INTERFACE.md when it lands; everything that
 * depends on the contract's exact shape is in this file and in receivable.ts):
 *  A1. getReceivable(id) returns ONE struct with fields in this order:
 *      seller, buyer, investor, invoiceHash, faceAmount, dueDate, discountBps, status.
 *  A2. Ids are sequential. The first id is 0 or 1 (both handled); an unused id returns
 *      status None or reverts.
 *  A3. Every event has the receivable id as its FIRST indexed argument.
 *  A4. fund() pulls faceAmount * (10000 - discountBps) / 10000 USDC from the investor
 *      (floor division) and pays it to the seller.
 *  A5. repay() pulls faceAmount USDC from the buyer and pays the investor.
 *  A6. Status enum order: None, Registered, Confirmed, Funded, Repaid, Defaulted.
 */

export const marketAbi = [
  {
    type: "function",
    name: "register",
    stateMutability: "nonpayable",
    inputs: [
      { name: "invoiceHash", type: "bytes32" },
      { name: "buyer", type: "address" },
      { name: "faceAmount", type: "uint256" },
      { name: "dueDate", type: "uint64" },
      { name: "discountBps", type: "uint16" },
    ],
    outputs: [{ name: "id", type: "uint256" }],
  },
  { type: "function", name: "confirm", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { type: "function", name: "fund", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { type: "function", name: "repay", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { type: "function", name: "markDefaulted", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  {
    type: "function",
    name: "getReceivable",
    stateMutability: "view",
    inputs: [{ name: "id", type: "uint256" }],
    outputs: [
      {
        name: "",
        type: "tuple",
        components: [
          { name: "seller", type: "address" },
          { name: "buyer", type: "address" },
          { name: "investor", type: "address" },
          { name: "invoiceHash", type: "bytes32" },
          { name: "faceAmount", type: "uint256" },
          { name: "dueDate", type: "uint64" },
          { name: "discountBps", type: "uint16" },
          { name: "status", type: "uint8" },
        ],
      },
    ],
  },
  {
    type: "event",
    name: "Registered",
    inputs: [
      { name: "id", type: "uint256", indexed: true },
      { name: "seller", type: "address", indexed: true },
      { name: "buyer", type: "address", indexed: true },
    ],
  },
  { type: "event", name: "Confirmed", inputs: [{ name: "id", type: "uint256", indexed: true }] },
  { type: "event", name: "Funded", inputs: [{ name: "id", type: "uint256", indexed: true }] },
  { type: "event", name: "Repaid", inputs: [{ name: "id", type: "uint256", indexed: true }] },
  { type: "event", name: "Defaulted", inputs: [{ name: "id", type: "uint256", indexed: true }] },
] as const;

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

/** Event names in timeline order. */
export const EVENT_NAMES = ["Registered", "Confirmed", "Funded", "Repaid", "Defaulted"] as const;
export type EventName = (typeof EVENT_NAMES)[number];
