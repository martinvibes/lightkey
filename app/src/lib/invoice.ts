/**
 * Recovers who signed a Fiber invoice, from the invoice string alone.
 *
 * Fiber's `parse_invoice` RPC also accepts unsigned invoices, so "it parsed"
 * says nothing about who issued it. This check does: it recomputes the hash the
 * issuer's node signed and recovers the public key from the signature. It has
 * no Node-only imports, so the receipt panel runs it in the browser too.
 *
 * Layout (fiber-types/src/invoice.rs at v0.10.1):
 *   bech32m( hrp = currency + amount,
 *            data = [signed flag] ++ base32(compressed invoice data) ++ [104 groups of signature] )
 *   signed hash = sha256( hrp bytes ++ bytes of the data groups, zero-padded to a byte boundary )
 *   signature   = 64 bytes compact ECDSA (secp256k1) ++ 1 byte recovery id
 */
import { secp256k1 } from "@noble/curves/secp256k1.js";
import { bytesToHex, sha256 } from "./preimage";

const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32M_CONST = 0x2bc830a3;
const SIGNATURE_GROUPS = 104;

function polymod(values: number[]): number {
  const gen = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= gen[i];
  }
  return chk >>> 0;
}

function decodeBech32m(text: string): { hrp: string; groups: number[] } {
  const lower = text.toLowerCase();
  const split = lower.lastIndexOf("1");
  if (split < 1 || split + 7 > lower.length) throw new Error("not a bech32m string");
  const hrp = lower.slice(0, split);
  const groups = [...lower.slice(split + 1)].map((ch) => {
    const value = CHARSET.indexOf(ch);
    if (value < 0) throw new Error("invalid bech32m character");
    return value;
  });
  const expanded = [...hrp].map((c) => c.charCodeAt(0) >>> 5).concat(0, [...hrp].map((c) => c.charCodeAt(0) & 31));
  if (polymod(expanded.concat(groups)) !== BECH32M_CONST) throw new Error("bech32m checksum does not match");
  return { hrp, groups: groups.slice(0, -6) };
}

/** Packs 5-bit groups into bytes, dropping any bits left over at the end. */
function groupsToBytes(groups: number[]): Uint8Array {
  const out = new Uint8Array(Math.floor((groups.length * 5) / 8));
  let acc = 0;
  let bits = 0;
  let index = 0;
  for (const group of groups) {
    acc = (acc << 5) | group;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      out[index++] = (acc >>> bits) & 0xff;
      acc &= (1 << bits) - 1;
    }
  }
  return out;
}

export type InvoiceSigner = {
  /** Compressed public key recovered from the signature, 0x-less hex, or null if the invoice is unsigned or malformed. */
  signer: string | null;
  /** The hash the signature covers. */
  signedHash: string | null;
};

export function recoverInvoiceSigner(invoice: string): InvoiceSigner {
  try {
    const { hrp, groups } = decodeBech32m(invoice.trim());
    if (groups[0] !== 1 || groups.length <= SIGNATURE_GROUPS + 1) return { signer: null, signedHash: null };

    const body = groups.slice(1, groups.length - SIGNATURE_GROUPS);
    const overhang = (body.length * 5) % 8;
    if (overhang > 0) body.push(0);
    if (overhang > 0 && overhang < 3) body.push(0);

    const hrpBytes = new TextEncoder().encode(hrp);
    const bodyBytes = groupsToBytes(body);
    const message = new Uint8Array(hrpBytes.length + bodyBytes.length);
    message.set(hrpBytes);
    message.set(bodyBytes, hrpBytes.length);
    const hash = sha256(message);

    const signature = groupsToBytes(groups.slice(groups.length - SIGNATURE_GROUPS));
    if (signature.length !== 65) return { signer: null, signedHash: null };
    const point = secp256k1.Signature.fromBytes(signature.slice(0, 64), "compact").addRecoveryBit(signature[64]).recoverPublicKey(hash);
    return { signer: bytesToHex(point.toBytes(true)).slice(2), signedHash: bytesToHex(hash) };
  } catch {
    return { signer: null, signedHash: null };
  }
}

/** True when the invoice carries a valid signature made by `pubkey`. */
export function invoiceSignedBy(invoice: string, pubkey: string): boolean {
  const { signer } = recoverInvoiceSigner(invoice);
  return signer !== null && signer === pubkey.toLowerCase().replace(/^0x/, "");
}
