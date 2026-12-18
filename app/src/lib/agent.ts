/**
 * Agent service: the shop or reseller's side.
 *
 * The agent holds one float in its own Fiber channel and has no account,
 * contract or credit line with the issuer. It talks to the issuer only through
 * the issuer's public HTTP API, and to money only through its own Fiber node.
 */
import { asset, config } from "./config";
import { FiberNode, FiberRpcError, fromHex, invoiceAttr, sameScript, type Invoice, type Payment } from "./fiber";
import { invoiceSignedBy } from "./invoice";
import { decodePreimage, preimageMatchesHash } from "./preimage";
import { db, type PurchaseRow, type PurchaseStatus } from "./store";

const node = new FiberNode("agent", config.agentRpc);

type Catalog = {
  issuer: { name: string; pubkey: string };
  asset: { symbol: string; decimals: number };
  currency: string;
  suggestedMarginPct: number;
  plans: { days: number; amount: string }[];
};

type Quote = {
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

export type Check = { label: string; ok: boolean };

export type PurchaseResult = {
  status: PurchaseStatus;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  issuerName: string;
  /** Present only when the payment settled. */
  code?: string;
  receipt?: {
    invoice: string;
    paymentHash: string;
    preimage: string;
    issuerPubkey: string;
    fee: string;
    settledMs: number;
    /** "node" = the agent's own Fiber node returned the secret; "redelivery" = fetched from the issuer and verified. */
    source: "node" | "redelivery";
  };
  checks: Check[];
  error?: string;
  float: { before: string; after: string };
};

// The issuer key the agent trusts. Pinned from the environment when set;
// otherwise remembered from first contact, which is how the demo onboards.
const pinned = globalThis as unknown as { __lightkeyIssuerPubkey?: string };

async function issuerApi<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${config.issuerApiUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });
  } catch {
    throw new Error("The solar company's service did not answer.");
  }
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? `The solar company's service returned ${res.status}.`);
  return body;
}

export async function fetchCatalog(): Promise<Catalog> {
  const catalog = await issuerApi<Catalog>("/api/issuer/catalog");
  pinned.__lightkeyIssuerPubkey ??= process.env.LIGHTKEY_ISSUER_PUBKEY ?? catalog.issuer.pubkey;
  return catalog;
}

/** Spendable float: what the agent can send right now through its channels in this asset. */
export async function float(): Promise<bigint> {
  const channels = await node.channels();
  return channels
    .filter((c) => c.state.state_name === "ChannelReady" && sameScript(c.funding_udt_type_script, asset.udtTypeScript))
    .reduce((sum, c) => sum + fromHex(c.local_balance), BigInt(0));
}

/**
 * Everything the agent verifies before any money moves. The invoice is the
 * issuer's signed statement of the deal, so it must say exactly what was
 * ordered, at the published price, payable only to the pinned issuer key.
 */
function checkInvoice(invoice: Invoice, quote: Quote, expectedAmount: string, serial: string, days: number): Check[] {
  const udtAttr = invoiceAttr(invoice, "udt_script");
  return [
    { label: "Payable only to the solar company's known key", ok: invoiceAttr(invoice, "payee_public_key") === pinned.__lightkeyIssuerPubkey },
    // The node's parser also accepts unsigned invoices, so recover the signer from the invoice string itself.
    { label: "Signature recovers to the solar company's key", ok: invoiceSignedBy(quote.invoice, pinned.__lightkeyIssuerPubkey ?? "") },
    { label: "Price matches the published price list", ok: fromHex(invoice.amount) === BigInt(expectedAmount) },
    { label: `Names this device and bundle (${serial}, ${days} days)`, ok: invoiceAttr(invoice, "description") === `lightkey:v1:${serial}:${days}d` },
    { label: "Secret is locked with sha256", ok: invoiceAttr(invoice, "hash_algorithm") === "sha256" },
    { label: `Priced in ${asset.symbol} on the expected network`, ok: invoice.currency === config.currency && Boolean(udtAttr) === Boolean(asset.udtTypeScript) },
    { label: "Same payment hash as the quote", ok: invoice.data.payment_hash === quote.paymentHash },
  ];
}

function savePurchase(row: PurchaseRow) {
  db()
    .prepare(
      `INSERT INTO purchases (payment_hash, issuer_pubkey, serial, days, amount, asset, invoice, receipt_token,
                              status, preimage_hex, fee, error, created_at, settled_ms)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(payment_hash) DO UPDATE SET status = excluded.status, preimage_hex = excluded.preimage_hex,
         fee = excluded.fee, error = excluded.error, settled_ms = excluded.settled_ms`,
    )
    .run(
      row.payment_hash, row.issuer_pubkey, row.serial, row.days, row.amount, row.asset, row.invoice, row.receipt_token,
      row.status, row.preimage_hex, row.fee, row.error, row.created_at, row.settled_ms,
    );
}

async function waitForPayment(paymentHash: string, deadline: number): Promise<Payment> {
  for (;;) {
    const payment = await node.getPayment(paymentHash);
    if (payment.status === "Success" || payment.status === "Failed" || Date.now() > deadline) return payment;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
}

/**
 * Gets the secret for a settled payment. Normally the agent's own node has it.
 * If the node reports success without one, ask the issuer to redeliver and
 * accept the answer only if it hashes to the payment hash that was paid.
 */
async function secretFor(payment: Payment, quote: Quote): Promise<{ preimage: string; source: "node" | "redelivery" }> {
  if (payment.payment_preimage && (await preimageMatchesHash(payment.payment_preimage, quote.paymentHash))) {
    return { preimage: payment.payment_preimage, source: "node" };
  }
  const { preimage } = await issuerApi<{ preimage: string }>(
    `/api/issuer/receipt/${quote.paymentHash}?token=${quote.receiptToken}`,
  );
  if (!(await preimageMatchesHash(preimage, quote.paymentHash))) {
    throw new Error("The solar company's redelivered secret does not match the payment.");
  }
  return { preimage, source: "redelivery" };
}

/** Buys `days` of light for device `serial` and returns the unlock code, or explains why no money moved. */
export async function buy(serial: string, days: number): Promise<PurchaseResult> {
  const catalog = await fetchCatalog();
  const plan = catalog.plans.find((p) => p.days === days);
  if (!plan) throw new Error(`${catalog.issuer.name} does not sell a ${days}-day bundle.`);

  const quote = await issuerApi<Quote>("/api/issuer/quote", { method: "POST", body: JSON.stringify({ serial, days }) });
  const before = await float();
  const base = {
    serial,
    days,
    amount: plan.amount,
    asset: catalog.asset.symbol,
    issuerName: catalog.issuer.name,
  };
  const row: PurchaseRow = {
    payment_hash: quote.paymentHash,
    issuer_pubkey: pinned.__lightkeyIssuerPubkey!,
    serial,
    days,
    amount: plan.amount,
    asset: catalog.asset.symbol,
    invoice: quote.invoice,
    receipt_token: quote.receiptToken,
    status: "pending",
    preimage_hex: null,
    fee: "0",
    error: null,
    created_at: Date.now(),
    settled_ms: null,
  };

  const checks = checkInvoice(await node.parseInvoice(quote.invoice), quote, plan.amount, serial, days);
  if (checks.some((c) => !c.ok)) {
    const error = "The solar company's invoice does not match the order, so it was not paid.";
    savePurchase({ ...row, status: "refused", error });
    return { ...base, status: "refused", checks, error, float: { before: before.toString(), after: before.toString() } };
  }

  const started = Date.now();
  let payment: Payment;
  try {
    await node.sendPayment({ invoice: quote.invoice, timeoutSeconds: config.paymentTimeoutSeconds });
    payment = await waitForPayment(quote.paymentHash, started + (config.paymentTimeoutSeconds + 5) * 1000);
  } catch (err) {
    if (!(err instanceof FiberRpcError)) throw err;
    payment = { status: "Failed", failed_error: err.message } as Payment;
  }
  const settledMs = Date.now() - started;
  const after = (await float()).toString();
  const floatView = { before: before.toString(), after };

  if (payment.status === "Success") {
    const { preimage, source } = await secretFor(payment, quote);
    const { code } = decodePreimage(preimage);
    const fee = fromHex(payment.fee).toString();
    savePurchase({ ...row, status: "paid", preimage_hex: preimage, fee, settled_ms: settledMs });
    return {
      ...base,
      status: "paid",
      code,
      checks,
      float: floatView,
      receipt: {
        invoice: quote.invoice,
        paymentHash: quote.paymentHash,
        preimage,
        issuerPubkey: pinned.__lightkeyIssuerPubkey!,
        fee,
        settledMs,
        source,
      },
    };
  }

  if (payment.status === "Failed") {
    const error = explainFailure(payment.failed_error);
    savePurchase({ ...row, status: "failed", error, settled_ms: settledMs });
    return { ...base, status: "failed", checks, error, float: floatView };
  }

  // Neither settled nor failed inside the window: the funds are locked in
  // transit, not lost. They either reach the issuer (and the code arrives) or
  // return to the float when the payment times out.
  const error = "The payment is still in transit. Your float is locked, not spent: it will either buy the code or come back.";
  savePurchase({ ...row, status: "pending", error });
  return { ...base, status: "pending", checks, error, float: floatView };
}

function explainFailure(raw: string | null): string {
  const text = raw ?? "";
  if (/no path found|Failed to build route/i.test(text)) return "No route to the solar company right now, so nothing was sent.";
  if (/expired|Expiry/i.test(text)) return "The quote expired before the payment arrived.";
  if (/insufficient|not enough|liquidity|balance/i.test(text)) return "Not enough float in the channel for this bundle.";
  if (/Cancel/i.test(text)) return "The solar company withdrew this quote.";
  return text ? `The payment did not go through (${text.slice(0, 140)}).` : "The payment did not go through.";
}

/** Re-checks a purchase that was left pending. */
export async function recheck(paymentHash: string): Promise<PurchaseRow | undefined> {
  const row = db().prepare("SELECT * FROM purchases WHERE payment_hash = ?").get(paymentHash) as PurchaseRow | undefined;
  if (!row || row.status !== "pending") return row;
  const payment = await node.getPayment(paymentHash);
  if (payment.status === "Success" && payment.payment_preimage) {
    savePurchase({ ...row, status: "paid", preimage_hex: payment.payment_preimage, fee: fromHex(payment.fee).toString(), error: null });
  } else if (payment.status === "Failed") {
    savePurchase({ ...row, status: "failed", error: explainFailure(payment.failed_error) });
  }
  return db().prepare("SELECT * FROM purchases WHERE payment_hash = ?").get(paymentHash) as PurchaseRow;
}

export type PurchaseView = {
  paymentHash: string;
  serial: string;
  days: number;
  amount: string;
  asset: string;
  status: PurchaseStatus;
  code: string | null;
  fee: string;
  error: string | null;
  createdAt: number;
  settledMs: number | null;
};

export async function agentState() {
  const [catalog, balance, info] = await Promise.all([fetchCatalog(), float(), node.nodeInfo()]);
  const rows = db().prepare("SELECT * FROM purchases ORDER BY created_at DESC LIMIT 30").all() as PurchaseRow[];
  return {
    agent: { pubkey: info.pubkey },
    catalog,
    float: balance.toString(),
    purchases: rows.map<PurchaseView>((r) => ({
      paymentHash: r.payment_hash,
      serial: r.serial,
      days: r.days,
      amount: r.amount,
      asset: r.asset,
      status: r.status,
      code: r.preimage_hex ? decodePreimage(r.preimage_hex).code : null,
      fee: r.fee,
      error: r.error,
      createdAt: r.created_at,
      settledMs: r.settled_ms,
    })),
  };
}
