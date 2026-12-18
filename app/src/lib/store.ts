/**
 * SQLite store (Node's built-in driver, no native dependency).
 *
 * The issuer tables and the agent table would live in separate companies'
 * databases in a real deployment. They share one file here only because the
 * demo runs both parties in one process; no query joins across them.
 */
import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "./config";

export type DeviceRow = {
  serial: string;
  name: string;
  secret_key_hex: string;
  starting_code: number;
  /** OpenPAYGO count of the last token that was paid for. */
  count: number;
  created_at: number;
};

export type SaleStatus = "open" | "paid" | "cancelled" | "expired";

export type SaleRow = {
  payment_hash: string;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  /** OpenPAYGO count this token occupies on the device. */
  token_count: number;
  preimage_hex: string;
  invoice: string;
  /** Lets the original buyer ask for redelivery; never leaves the quote response. */
  receipt_token: string;
  status: SaleStatus;
  created_at: number;
  expires_at: number;
  paid_at: number | null;
};

export type PurchaseStatus = "paid" | "failed" | "pending" | "refused";

export type PurchaseRow = {
  payment_hash: string;
  issuer_pubkey: string;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  invoice: string;
  receipt_token: string;
  status: PurchaseStatus;
  preimage_hex: string | null;
  fee: string;
  error: string | null;
  created_at: number;
  settled_ms: number | null;
};

const globalForDb = globalThis as unknown as { __lightkeyDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (globalForDb.__lightkeyDb) return globalForDb.__lightkeyDb;
  mkdirSync(config.dataDir, { recursive: true });
  const database = new DatabaseSync(path.join(config.dataDir, "lightkey.sqlite"));
  database.exec(`
    PRAGMA journal_mode = WAL;

    -- issuer side
    CREATE TABLE IF NOT EXISTS devices (
      serial TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      secret_key_hex TEXT NOT NULL,
      starting_code INTEGER NOT NULL,
      count INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sales (
      payment_hash TEXT PRIMARY KEY,
      serial TEXT NOT NULL REFERENCES devices(serial),
      days INTEGER NOT NULL,
      amount TEXT NOT NULL,
      asset TEXT NOT NULL,
      token_count INTEGER NOT NULL,
      preimage_hex TEXT NOT NULL,
      invoice TEXT NOT NULL,
      receipt_token TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      paid_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS sales_by_device ON sales(serial, status);

    -- agent side
    CREATE TABLE IF NOT EXISTS purchases (
      payment_hash TEXT PRIMARY KEY,
      issuer_pubkey TEXT NOT NULL,
      serial TEXT NOT NULL,
      days INTEGER NOT NULL,
      amount TEXT NOT NULL,
      asset TEXT NOT NULL,
      invoice TEXT NOT NULL,
      receipt_token TEXT NOT NULL,
      status TEXT NOT NULL,
      preimage_hex TEXT,
      fee TEXT NOT NULL DEFAULT '0',
      error TEXT,
      created_at INTEGER NOT NULL,
      settled_ms INTEGER
    );
  `);
  globalForDb.__lightkeyDb = database;
  return database;
}

/** Runs `fn` inside one transaction; SQLite calls are synchronous so this is atomic. */
export function transaction<T>(fn: () => T): T {
  const database = db();
  database.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    database.exec("COMMIT");
    return out;
  } catch (err) {
    database.exec("ROLLBACK");
    throw err;
  }
}
