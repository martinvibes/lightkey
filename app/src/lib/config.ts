/**
 * Runtime configuration. Everything has a local-demo default so `npm run dev`
 * works against the three nodes started by fiber/scripts.
 */

export type Script = { code_hash: string; hash_type: string; args: string };

export type Asset = {
  symbol: string;
  decimals: number;
  /** Absent for native CKB; the UDT type script for a stablecoin channel. */
  udtTypeScript?: Script;
};

const RUSD_TESTNET: Script = {
  code_hash: "0x1142755a044bf2ee358cba9f2da187ce928c91cd4dc8692ded0337efa677d21a",
  hash_type: "type",
  args: "0x878fcc6f1f08d48e87bb1c3b3d5083f23f8a39c5d5c764f253b55b998526439b",
};

const assetName = (process.env.LIGHTKEY_ASSET ?? "CKB").toUpperCase();

export const asset: Asset =
  assetName === "RUSD"
    ? { symbol: "RUSD", decimals: 8, udtTypeScript: RUSD_TESTNET }
    : { symbol: "CKB", decimals: 8 };

const unit = BigInt(10) ** BigInt(asset.decimals);

/** Wholesale price the issuer charges per day of light, in base units. */
const pricePerDay =
  process.env.LIGHTKEY_PRICE_PER_DAY !== undefined
    ? BigInt(process.env.LIGHTKEY_PRICE_PER_DAY)
    : asset.symbol === "RUSD"
      ? (unit * BigInt(15)) / BigInt(100) // 0.15 RUSD
      : unit * BigInt(10); // 10 CKB

export const config = {
  issuerRpc: process.env.ISSUER_RPC_URL ?? "http://127.0.0.1:8237",
  hubRpc: process.env.HUB_RPC_URL ?? "http://127.0.0.1:8247",
  agentRpc: process.env.AGENT_RPC_URL ?? "http://127.0.0.1:8257",
  /** Where the hub dials the issuer. The peer id is added from the issuer's key. */
  issuerP2pAddr: process.env.ISSUER_P2P_ADDR ?? "/ip4/127.0.0.1/tcp/8238",
  /** Where the agent dials the hub. */
  hubP2pAddr: process.env.HUB_P2P_ADDR ?? "/ip4/127.0.0.1/tcp/8248",
  /** Fibt = testnet, Fibd = devnet, Fibb = mainnet. */
  currency: process.env.FIBER_CURRENCY ?? "Fibt",
  dataDir: process.env.LIGHTKEY_DATA_DIR ?? "./data",
  /** Base URL of the issuer's public API, as the agent reaches it. */
  issuerApiUrl: process.env.ISSUER_API_URL ?? `http://127.0.0.1:${process.env.PORT ?? 3000}`,
  issuerName: process.env.LIGHTKEY_ISSUER_NAME ?? "Sunhaven Solar",
  pricePerDay,
  /** Bundles an agent can sell, in days. */
  plans: [1, 3, 7, 30],
  /** Commission the issuer suggests on top of wholesale, in percent. */
  suggestedMarginPct: 5,
  /** How long a quote stays payable. */
  quoteTtlSeconds: 180,
  /** How long the agent waits for a payment before calling it pending. */
  paymentTimeoutSeconds: 30,
  /** How long the "issuer unreachable" demo switch stays on before it heals. */
  outageSeconds: 90,
} as const;

export function formatAmount(base: bigint | string, digits = 2): string {
  const value = typeof base === "string" ? BigInt(base) : base;
  const whole = value / unit;
  const frac = ((value % unit) * BigInt(10) ** BigInt(digits)) / unit;
  return `${whole.toLocaleString("en-US")}.${frac.toString().padStart(digits, "0")}`;
}
