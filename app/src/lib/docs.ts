/** Words the home page and the docs page both use, kept in one place so they cannot drift apart. */

export const REPO = "https://github.com/martinvibes/lightkey";

export const DOC_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "sale", label: "How a sale works" },
  { id: "secret", label: "The secret" },
  { id: "checks", label: "Checks before paying" },
  { id: "failures", label: "When something fails" },
  { id: "proof", label: "Live proof" },
  { id: "wallet", label: "No wallet needed" },
  { id: "real", label: "Real and simulated" },
  { id: "api", label: "API" },
  { id: "run", label: "Run it yourself" },
] as const;

export const REAL = [
  "Three Fiber nodes on CKB testnet, joined by two funded channels.",
  "Every invoice is created and signed by the solar company\u2019s node.",
  "Every sale is a two-hop payment, and the secret comes back from the agent\u2019s own node.",
  "The codes come from EnAccess\u2019s OpenPAYGO library, the algorithm real kits run.",
  "The outage switch really drops the hub\u2019s connection to the solar company.",
];

export const SIMULATED = [
  "The kit is a keypad in your browser, not hardware. Its code check is the real one.",
  "The agent\u2019s app and the solar company\u2019s service share one server.",
  "The customer\u2019s cash, and reading the code out loud.",
  "Prices are in testnet CKB, not a stablecoin.",
  "Every visitor spends from the same float.",
];

/** Where a chain's transactions can be looked up. A local devnet has no public explorer. */
export function explorerTx(chain: string, hash: string): string | null {
  if (chain === "testnet") return `https://testnet.explorer.nervos.org/transaction/${hash}`;
  if (chain === "mainnet") return `https://explorer.nervos.org/transaction/${hash}`;
  return null;
}
