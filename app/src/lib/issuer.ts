/**
 * Issuer service: the solar company's side.
 *
 * It owns the device keys, mints OpenPAYGO codes, and sells each code by
 * putting it inside the preimage of a Fiber invoice. The code leaves this
 * service in exactly one way: the Fiber node releases the preimage when it
 * claims the payment.
 */
import { randomBytes, randomInt } from "node:crypto";
import { asset, config } from "./config";
import { FiberNode, FiberRpcError } from "./fiber";
import { generateAddTimeToken } from "./openpaygo";
import { bytesToHex, decodePreimage, encodePreimage, sha256Hex } from "./preimage";
import { db, transaction, type DeviceRow, type SaleRow } from "./store";

export class IssuerError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const node = new FiberNode("issuer", config.issuerRpc);

let cachedPubkey: string | undefined;
export async function issuerPubkey(): Promise<string> {
  cachedPubkey ??= (await node.nodeInfo()).pubkey;
  return cachedPubkey;
}

export function priceFor(days: number): bigint {
  return config.pricePerDay * BigInt(days);
}

/** What the agent signs up to: who the issuer is and what each bundle costs. */
export async function catalog() {
  return {
    issuer: { name: config.issuerName, pubkey: await issuerPubkey() },
    asset: { symbol: asset.symbol, decimals: asset.decimals },
    currency: config.currency,
    suggestedMarginPct: config.suggestedMarginPct,
    plans: config.plans.map((days) => ({ days, amount: priceFor(days).toString() })),
  };
}

/** The line the issuer signs into every invoice, binding it to one device and one bundle. */
export function describeSale(serial: string, days: number): string {
  return `lightkey:v1:${serial}:${days}d`;
}

// ---------------------------------------------------------------- devices

export function getDevice(serial: string): DeviceRow | undefined {
  return db().prepare("SELECT * FROM devices WHERE serial = ?").get(serial) as DeviceRow | undefined;
}

export function listDevices(): DeviceRow[] {
  return db().prepare("SELECT * FROM devices ORDER BY created_at DESC LIMIT 200").all() as DeviceRow[];
}

const MAX_DEVICES = 5000;

/**
 * Registers a new device and returns its keys. In production this happens once
 * at the factory and the key never travels again; the demo hands it to the
 * browser because the browser is playing the part of the device.
 */
export function provisionDevice(name: string): DeviceRow {
  const total = (db().prepare("SELECT COUNT(*) AS n FROM devices").get() as { n: number }).n;
  if (total >= MAX_DEVICES) throw new IssuerError(503, "The demo has registered too many devices. Try again later.");
  const device: DeviceRow = {
    serial: `SH-${randomInt(100000, 999999)}`,
    name: name.trim().slice(0, 40) || "Solar home kit",
    secret_key_hex: randomBytes(16).toString("hex"),
    starting_code: randomInt(100_000_000, 999_999_999),
    count: 0,
    created_at: Date.now(),
  };
  db()
    .prepare("INSERT INTO devices (serial, name, secret_key_hex, starting_code, count, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(device.serial, device.name, device.secret_key_hex, device.starting_code, device.count, device.created_at);
  return device;
}

// ------------------------------------------------------------------ sales

function getSale(paymentHash: string): SaleRow | undefined {
  return db().prepare("SELECT * FROM sales WHERE payment_hash = ?").get(paymentHash) as SaleRow | undefined;
}

function setSaleStatus(paymentHash: string, status: "cancelled" | "expired") {
  db().prepare("UPDATE sales SET status = ? WHERE payment_hash = ? AND status = 'open'").run(status, paymentHash);
}

/** Marks a sale paid and moves the device's counter past the code that was just revealed. */
function markPaid(sale: SaleRow) {
  transaction(() => {
    const changed = db()
      .prepare("UPDATE sales SET status = 'paid', paid_at = ? WHERE payment_hash = ? AND status = 'open'")
      .run(Date.now(), sale.payment_hash);
    if (changed.changes > 0) {
      db().prepare("UPDATE devices SET count = MAX(count, ?) WHERE serial = ?").run(sale.token_count, sale.serial);
    }
  });
}

/** Brings one open sale in line with what the Fiber node says happened to its invoice. */
async function refreshSale(sale: SaleRow): Promise<SaleRow> {
  if (sale.status !== "open") return sale;
  const { status } = await node.getInvoice(sale.payment_hash);
  if (status === "Paid") markPaid(sale);
  else if (status === "Cancelled") setSaleStatus(sale.payment_hash, "cancelled");
  else if (status === "Expired") setSaleStatus(sale.payment_hash, "expired");
  else if (status === "Open" && Date.now() > sale.expires_at) {
    // Past our own deadline: close it on the node so the code can never be bought late.
    if (await cancelOnNode(sale.payment_hash)) setSaleStatus(sale.payment_hash, "expired");
  }
  return getSale(sale.payment_hash)!;
}

/** True once the node confirms the invoice can no longer be paid. */
async function cancelOnNode(paymentHash: string): Promise<boolean> {
  try {
    return (await node.cancelInvoice(paymentHash)).status === "Cancelled";
  } catch (err) {
    if (err instanceof FiberRpcError) return false; // already paid, received or gone
    throw err;
  }
}

export async function refreshOpenSales(): Promise<void> {
  const open = db().prepare("SELECT * FROM sales WHERE status = 'open'").all() as SaleRow[];
  for (const sale of open) {
    try {
      await refreshSale(sale);
    } catch {
      // Node unreachable: leave the sale open and try again on the next pass.
    }
  }
}

// One quote at a time per device, so two sales can never be given the same counter.
const deviceLocks = new Map<string, Promise<unknown>>();
function withDeviceLock<T>(serial: string, fn: () => Promise<T>): Promise<T> {
  const previous = deviceLocks.get(serial) ?? Promise.resolve();
  const run = previous.then(fn, fn);
  const tail = run.catch(() => undefined);
  deviceLocks.set(serial, tail);
  void tail.then(() => {
    if (deviceLocks.get(serial) === tail) deviceLocks.delete(serial);
  });
  return run;
}

export type Quote = {
  paymentHash: string;
  invoice: string;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  expiresAt: number;
  issuerPubkey: string;
  receiptToken: string;
};

/**
 * Prices a bundle for a device and returns a Fiber invoice whose preimage
 * holds the unlock code.
 *
 * Counter rule: a device has at most one payable invoice at a time. Asking for
 * a new quote first cancels the previous one on the Fiber node, and only then
 * reuses its counter. A cancelled invoice can no longer be paid, so its code
 * was never revealed and the counter is free. This stops unpaid quotes from
 * pushing the issuer's counter beyond what the offline device will accept.
 */
export async function quote(serial: string, days: number): Promise<Quote> {
  if (!config.plans.includes(days as (typeof config.plans)[number])) {
    throw new IssuerError(400, `Bundles on sale are ${config.plans.join(", ")} days.`);
  }
  return withDeviceLock(serial, async () => {
    if (!getDevice(serial)) throw new IssuerError(404, `No device with serial ${serial} is registered with ${config.issuerName}.`);

    const open = db().prepare("SELECT * FROM sales WHERE serial = ? AND status = 'open'").all(serial) as SaleRow[];
    for (const sale of open) {
      let current = await refreshSale(sale);
      if (current.status === "open" && (await cancelOnNode(current.payment_hash))) {
        setSaleStatus(current.payment_hash, "cancelled");
        current = getSale(current.payment_hash)!;
      }
      if (current.status === "open") current = await refreshSale(current);
      if (current.status === "open") {
        throw new IssuerError(409, "A payment for this device is arriving right now. Wait a few seconds and try again.");
      }
    }

    // Re-read: the loop above may have recorded a payment and moved the counter.
    const device = getDevice(serial)!;
    const token = generateAddTimeToken(
      { secretKeyHex: device.secret_key_hex, startingCode: device.starting_code },
      device.count,
      days,
    );

    const preimage = encodePreimage(token.code, randomBytes(27));
    const preimageHex = bytesToHex(preimage);
    const paymentHash = await sha256Hex(preimage);
    const amount = priceFor(days);

    const created = await node.newInvoice({
      amount,
      currency: config.currency,
      description: describeSale(serial, days),
      paymentPreimage: preimageHex,
      expirySeconds: config.quoteTtlSeconds,
      udtTypeScript: asset.udtTypeScript,
    });
    if (created.invoice.data.payment_hash !== paymentHash) {
      throw new IssuerError(500, "The Fiber node hashed the secret differently than expected.");
    }

    const now = Date.now();
    const sale: SaleRow = {
      payment_hash: paymentHash,
      serial,
      days,
      amount: amount.toString(),
      asset: asset.symbol,
      token_count: token.count,
      preimage_hex: preimageHex,
      invoice: created.invoice_address,
      receipt_token: randomBytes(16).toString("hex"),
      status: "open",
      created_at: now,
      expires_at: now + config.quoteTtlSeconds * 1000,
      paid_at: null,
    };
    db()
      .prepare(
        `INSERT INTO sales (payment_hash, serial, days, amount, asset, token_count, preimage_hex, invoice,
                            receipt_token, status, created_at, expires_at, paid_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        sale.payment_hash, sale.serial, sale.days, sale.amount, sale.asset, sale.token_count, sale.preimage_hex,
        sale.invoice, sale.receipt_token, sale.status, sale.created_at, sale.expires_at, sale.paid_at,
      );

    return {
      paymentHash,
      invoice: sale.invoice,
      serial,
      days,
      amount: sale.amount,
      asset: sale.asset,
      expiresAt: sale.expires_at,
      issuerPubkey: await issuerPubkey(),
      receiptToken: sale.receipt_token,
    };
  });
}

/**
 * Redelivery for a buyer whose node paid but did not hand back the preimage.
 * Only works once the invoice is paid, and only for the party that received
 * the quote. The buyer still checks the returned preimage against the payment
 * hash, so this path does not have to be trusted either.
 */
export async function redeliver(paymentHash: string, receiptToken: string): Promise<string> {
  const found = getSale(paymentHash);
  if (!found || found.receipt_token !== receiptToken) throw new IssuerError(404, "No such sale.");
  const sale = await refreshSale(found);
  if (sale.status !== "paid") throw new IssuerError(409, "This sale has not been paid, so there is no code to deliver.");
  return sale.preimage_hex;
}

// -------------------------------------------------------------- dashboard

export type SaleView = {
  paymentHash: string;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  status: SaleRow["status"];
  tokenCount: number;
  createdAt: number;
  paidAt: number | null;
  /** Shown only for paid sales: by then the buyer already holds it. */
  code: string | null;
};

export async function dashboard() {
  await refreshOpenSales();
  const sales = db().prepare("SELECT * FROM sales ORDER BY created_at DESC LIMIT 50").all() as SaleRow[];
  const totals = db()
    .prepare(
      `SELECT COUNT(*) AS paidCount, COALESCE(SUM(days), 0) AS daysSold
       FROM sales WHERE status = 'paid'`,
    )
    .get() as { paidCount: number; daysSold: number };
  const revenue = (db().prepare("SELECT amount FROM sales WHERE status = 'paid'").all() as { amount: string }[]).reduce(
    (sum, row) => sum + BigInt(row.amount),
    BigInt(0),
  );
  const deviceCount = (db().prepare("SELECT COUNT(*) AS n FROM devices").get() as { n: number }).n;
  return {
    issuer: { name: config.issuerName, pubkey: await issuerPubkey() },
    asset: asset.symbol,
    totals: { ...totals, revenue: revenue.toString(), devices: deviceCount },
    sales: sales.map<SaleView>((s) => ({
      paymentHash: s.payment_hash,
      serial: s.serial,
      days: s.days,
      amount: s.amount,
      asset: s.asset,
      status: s.status,
      tokenCount: s.token_count,
      createdAt: s.created_at,
      paidAt: s.paid_at,
      code: s.status === "paid" ? decodePreimage(s.preimage_hex).code : null,
    })),
  };
}
