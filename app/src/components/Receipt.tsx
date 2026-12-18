"use client";

import { useMemo } from "react";
import { recoverInvoiceSigner } from "@/lib/invoice";
import { bytesToHex, decodePreimage, groupCode, hexToBytes, sha256 } from "@/lib/preimage";
import type { PurchaseResult } from "@/lib/types";

function Hex({ children }: { children: string }) {
  return <code className="block overflow-x-auto rounded-lg bg-night px-3 py-2 font-mono text-[0.8rem] leading-relaxed whitespace-nowrap">{children}</code>;
}

/**
 * Everything on this panel is recomputed in the visitor's browser from the
 * invoice and the secret. Nothing is taken from the server's word.
 */
export default function Receipt({ result }: { result: PurchaseResult | null }) {
  const receipt = result?.status === "paid" ? result.receipt : undefined;

  const proof = useMemo(() => {
    if (!receipt) return null;
    const bytes = hexToBytes(receipt.preimage);
    const hash = bytesToHex(sha256(bytes));
    const hex = receipt.preimage.slice(2);
    const { signer } = recoverInvoiceSigner(receipt.invoice);
    return {
      signer,
      signedByIssuer: signer !== null && signer === receipt.issuerPubkey,
      hash,
      matches: hash === receipt.paymentHash.toLowerCase(),
      code: decodePreimage(receipt.preimage).code,
      version: hex.slice(0, 2),
      codeBytes: hex.slice(2, 10),
      random: hex.slice(10),
    };
  }, [receipt]);

  if (!result || !receipt || !proof) {
    return (
      <p className="text-mist">
        Sell a bundle and its receipt appears here: the invoice the issuer signed, the secret the agent got back, and a check, run in your browser, that
        one is the key to the other.
      </p>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-semibold">Before paying, the agent checked the invoice</h3>
        <ul className="mt-2 space-y-1 text-sm">
          {result.checks.map((check) => (
            <li key={check.label} className="flex gap-2">
              <span aria-hidden className={check.ok ? "text-ok" : "text-stop"}>
                {check.ok ? "✓" : "✗"}
              </span>
              <span>{check.label}</span>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h3 className="font-semibold">After paying, the receipt proves itself</h3>
        <dl className="mt-2 space-y-3 text-sm">
          <div>
            <dt className="text-mist">Who signed the invoice, recovered from its signature in your browser</dt>
            <dd className="mt-1">
              <Hex>{proof.signer ?? "no valid signature"}</Hex>
              <p className={`mt-1.5 font-semibold ${proof.signedByIssuer ? "text-ok" : "text-stop"}`}>
                {proof.signedByIssuer ? "✓ This is the issuer's node key. The issuer cannot deny writing this invoice." : "✗ Not the issuer's key."}
              </p>
            </dd>
          </div>
          <div>
            <dt className="text-mist">Payment hash, from that signed invoice</dt>
            <dd className="mt-1">
              <Hex>{receipt.paymentHash}</Hex>
            </dd>
          </div>
          <div>
            <dt className="text-mist">
              Secret, returned by {receipt.source === "node" ? "the agent's own Fiber node when the payment settled" : "the issuer on redelivery"}
            </dt>
            <dd className="mt-1">
              <Hex>{receipt.preimage}</Hex>
            </dd>
          </div>
          <div>
            <dt className="text-mist">sha256 of that secret, computed in your browser just now</dt>
            <dd className="mt-1">
              <Hex>{proof.hash}</Hex>
              <p className={`mt-1.5 font-semibold ${proof.matches ? "text-ok" : "text-stop"}`}>
                {proof.matches ? "✓ Identical to the payment hash. This secret is what the issuer was paid for." : "✗ Does not match the payment hash."}
              </p>
            </dd>
          </div>
        </dl>
      </div>

      <div>
        <h3 className="font-semibold">Where the code sits inside the secret</h3>
        <p className="mt-2 overflow-x-auto font-mono text-[0.8rem] leading-loose whitespace-nowrap">
          <span className="rounded bg-rise px-1.5 py-1">{proof.version}</span>{" "}
          <span className="rounded bg-lamp px-1.5 py-1 font-semibold text-night">{proof.codeBytes}</span>{" "}
          <span className="text-mist">{proof.random}</span>
        </p>
        <p className="mt-2 text-sm">
          One version byte, then four bytes that read as <span className="font-lcd text-xl leading-none text-lamp">{groupCode(proof.code)}</span>, then 27
          random bytes.
        </p>
        <p className="mt-2 text-sm text-mist">
          The random bytes matter. A 9-digit code has only a billion possibilities, so without them anyone holding the invoice could hash every code and find
          the right one without paying.
        </p>
      </div>
    </div>
  );
}
