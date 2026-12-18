"use client";

import { useMemo, type CSSProperties } from "react";
import { recoverInvoiceSigner } from "@/lib/invoice";
import { bytesToHex, decodePreimage, groupCode, hexToBytes, sha256 } from "@/lib/preimage";
import type { PurchaseResult } from "@/lib/types";
import { Lines } from "./ui";

/** What the agent's app checks on every invoice, shown before there is a sale to tick them off. */
const CHECKS = [
  "Payable only to the solar company's known key",
  "Signature recovers to the solar company's key",
  "Price matches the published price list",
  "Names this device and bundle",
  "Secret is locked with sha256",
  "Priced in the expected asset, on the expected network",
  "Same payment hash as the quote",
];

function Covered({ label }: { label: string }) {
  return <span className="cover wide" role="img" aria-label={label} />;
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

  const verified = Boolean(proof?.signedByIssuer && proof.matches);
  const checks: { label: string; ok: boolean | null }[] = result?.checks ?? CHECKS.map((label) => ({ label, ok: null }));

  return (
    <div className="split">
      <div className="stack" style={{ gap: 28 }}>
        <Lines id="check-heading">
          {[
            "Don\u2019t take our word.",
            <>
              Check it <em className="serif">in your browser.</em>
            </>,
          ]}
        </Lines>
        <p className="lede" data-reveal>
          {receipt
            ? "This is the receipt for the sale you just made. Your browser recovered the signer and hashed the secret itself; nothing here is taken from the server's word."
            : "Sell a bundle above and its receipt lands here: the invoice the solar company signed, and the secret the agent's node got back. Your browser recomputes the rest."}
        </p>

        <div data-reveal>
          <span className="label">Before paying, the agent&rsquo;s app checks the invoice</span>
          <ul className="checks mt-3">
            {checks.map((check) => (
              <li key={check.label} data-ok={check.ok === null ? undefined : String(check.ok)}>
                <span className="tick" aria-hidden="true">
                  {check.ok === null ? "" : check.ok ? "✓" : "✗"}
                </span>
                <span>{check.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="console" data-reveal style={{ "--d": 1 } as CSSProperties}>
        <div className="console-bar">
          <span className="kicker">{result && receipt ? `Receipt, ${result.serial}` : "Receipt"}</span>
          <span className={`stamp ${proof ? (verified ? "allow" : "refuse") : ""}`}>{proof ? (verified ? "Verified here" : "Does not verify") : "Waiting for a sale"}</span>
        </div>

        <div className="console-body">
          <div className="line">
            <span className="label">Signed by</span>
            <div>
              {proof && receipt ? <p className="hex">{proof.signer ?? "no valid signature"}</p> : <Covered label="Not yet known" />}
              <p className={`verdict ${proof ? (proof.signedByIssuer ? "allow" : "refuse") : ""}`}>
                {proof
                  ? proof.signedByIssuer
                    ? "✓ The solar company's node key, recovered from the invoice's signature. It cannot deny writing this invoice."
                    : "✗ Not the solar company's key."
                  : "The key that signed the invoice, recovered from its signature."}
              </p>
            </div>
          </div>

          <div className="line">
            <span className="label">Payment hash</span>
            <div>
              {receipt ? <p className="hex">{receipt.paymentHash}</p> : <Covered label="Not yet known" />}
              <p className="verdict">Written in the signed invoice. It is all a hop on the route sees before paying.</p>
            </div>
          </div>

          <div className="line">
            <span className="label">Secret</span>
            <div>
              {receipt ? <p className="hex surface">{receipt.preimage}</p> : <Covered label="Sealed until a payment settles" />}
              <p className="verdict">
                {receipt
                  ? receipt.source === "node"
                    ? "Handed back by the agent's own Fiber node when the payment settled."
                    : "Redelivered by the solar company and checked against the hash."
                  : "Sealed until a payment settles."}
              </p>
            </div>
          </div>

          <div className="line">
            <span className="label">sha256 of it</span>
            <div>
              {proof ? <p className="hex">{proof.hash}</p> : <Covered label="Not yet computed" />}
              <p className={`verdict ${proof ? (proof.matches ? "allow" : "refuse") : ""}`}>
                {proof
                  ? proof.matches
                    ? "✓ Identical to the payment hash. This secret is what the solar company was paid for."
                    : "✗ Does not match the payment hash."
                  : "Computed in your browser once the secret arrives."}
              </p>
            </div>
          </div>

          <div className="line">
            <span className="label">The code in it</span>
            <div>
              {proof ? (
                <>
                  <p className="hex">
                    <span className="text-muted">{proof.version}</span> <span className="marked">{proof.codeBytes}</span>{" "}
                    <span className="text-faint">{proof.random}</span>
                  </p>
                  <p className="verdict">
                    One version byte, then four bytes that read as <span className="code sm">{groupCode(proof.code)}</span>, then 27 random bytes. A 9-digit
                    code has only a billion possibilities, so without the random bytes anyone holding the invoice could hash every code and find the right
                    one without paying.
                  </p>
                </>
              ) : (
                <>
                  <Covered label="Sealed until a payment settles" />
                  <p className="verdict">Four bytes of the secret are the 9-digit code. The rest is random, so the hash gives nothing away.</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
