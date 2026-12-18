/**
 * Minimal typed client for the Fiber Network Node JSON-RPC (v0.10.x).
 * Only the calls LightKey needs are wrapped.
 */
import type { Script } from "./config";

export type InvoiceStatus = "Open" | "Cancelled" | "Expired" | "Received" | "Paid";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

type InvoiceAttr = Partial<{
  description: string;
  expiry_time: string;
  final_htlc_minimum_expiry_delta: string;
  hash_algorithm: "ckb_hash" | "sha256";
  payee_public_key: string;
  udt_script: string;
}>;

export type Invoice = {
  currency: string;
  amount: string | null;
  signature: string | null;
  data: { timestamp: string; payment_hash: string; attrs: InvoiceAttr[] };
};

export type Payment = {
  payment_hash: string;
  payment_preimage: string | null;
  status: PaymentStatus;
  created_at: string;
  last_updated_at: string;
  failed_error: string | null;
  fee: string;
};

export type Channel = {
  channel_id: string;
  pubkey: string;
  is_public: boolean;
  state: { state_name: string };
  local_balance: string;
  remote_balance: string;
  offered_tlc_balance: string;
  received_tlc_balance: string;
  funding_udt_type_script: Script | null;
  enabled: boolean;
  tlc_fee_proportional_millionths: string;
};

export type NodeInfo = {
  version: string;
  pubkey: string;
  node_name: string | null;
  channel_count: string;
  peers_count: string;
};

export class FiberRpcError extends Error {
  constructor(
    readonly method: string,
    readonly code: number | undefined,
    message: string,
  ) {
    super(message);
    this.name = "FiberRpcError";
  }
}

export class FiberNode {
  constructor(
    readonly label: string,
    private readonly url: string,
  ) {}

  private async call<T>(method: string, params?: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(this.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: 1, jsonrpc: "2.0", method, params: params === undefined ? [] : [params] }),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
    } catch (cause) {
      throw new FiberRpcError(method, undefined, `${this.label} node is not reachable (${String(cause)})`);
    }
    const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
    if (body.error) throw new FiberRpcError(method, body.error.code, body.error.message);
    return body.result as T;
  }

  nodeInfo() {
    return this.call<NodeInfo>("node_info");
  }

  async channels() {
    return (await this.call<{ channels: Channel[] }>("list_channels", {})).channels;
  }

  async peers() {
    return (await this.call<{ peers: { pubkey: string; address: string }[] }>("list_peers")).peers;
  }

  connectPeer(address: string) {
    return this.call<null>("connect_peer", { address });
  }

  disconnectPeer(pubkey: string) {
    return this.call<null>("disconnect_peer", { pubkey });
  }

  newInvoice(params: {
    amount: bigint;
    currency: string;
    description: string;
    paymentPreimage: string;
    expirySeconds: number;
    udtTypeScript?: Script;
  }) {
    return this.call<{ invoice_address: string; invoice: Invoice }>("new_invoice", {
      amount: toHex(params.amount),
      currency: params.currency,
      description: params.description,
      payment_preimage: params.paymentPreimage,
      // sha256 keeps the hash checkable by any standard tool and compatible
      // with Lightning via Fiber's cross-chain hub.
      hash_algorithm: "sha256",
      expiry: toHex(params.expirySeconds),
      ...(params.udtTypeScript ? { udt_type_script: params.udtTypeScript } : {}),
    });
  }

  async parseInvoice(invoice: string) {
    return (await this.call<{ invoice: Invoice }>("parse_invoice", { invoice })).invoice;
  }

  getInvoice(paymentHash: string) {
    return this.call<{ invoice_address: string; invoice: Invoice; status: InvoiceStatus }>("get_invoice", {
      payment_hash: paymentHash,
    });
  }

  cancelInvoice(paymentHash: string) {
    return this.call<{ status: InvoiceStatus }>("cancel_invoice", { payment_hash: paymentHash });
  }

  sendPayment(params: { invoice: string; timeoutSeconds: number }) {
    return this.call<Payment>("send_payment", {
      invoice: params.invoice,
      // Without a timeout a stalled hop can keep funds locked until the TLC expires.
      timeout: toHex(params.timeoutSeconds),
    });
  }

  /** Sends `amount` straight to a node, with no invoice. */
  keysend(targetPubkey: string, amount: bigint, udtTypeScript?: Script) {
    return this.call<Payment>("send_payment", {
      target_pubkey: targetPubkey,
      amount: toHex(amount),
      keysend: true,
      timeout: toHex(30),
      ...(udtTypeScript ? { udt_type_script: udtTypeScript } : {}),
    });
  }

  getPayment(paymentHash: string) {
    return this.call<Payment>("get_payment", { payment_hash: paymentHash });
  }
}

export function toHex(value: bigint | number): string {
  return "0x" + BigInt(value).toString(16);
}

export function fromHex(value: string | null | undefined): bigint {
  return value ? BigInt(value) : BigInt(0);
}

export function invoiceAttr<K extends keyof InvoiceAttr>(invoice: Invoice, key: K): InvoiceAttr[K] | undefined {
  for (const attr of invoice.data.attrs) if (key in attr) return attr[key];
  return undefined;
}

export function sameScript(a: Script | null | undefined, b: Script | null | undefined): boolean {
  if (!a || !b) return !a && !b;
  return a.code_hash === b.code_hash && a.hash_type === b.hash_type && a.args === b.args;
}
