import assert from "node:assert/strict";
import { test } from "node:test";
import { invoiceSignedBy, recoverInvoiceSigner } from "./invoice";

// A real invoice created by a Fiber v0.10.1 node on CKB testnet, and the public key of that node.
const INVOICE =
  "fibt30000000001peg6u5d34cwgfw0pmm6vkjjnjeq03jm7qeln509d2usrxdrypedtd20wmmuv2f6834s4udz776estp7zqmf09km6vfzd0gf6hd3qgpgcwt02e3u00k9wgz0cafj0c8qf5aen80kvqgsmqmyf34uefzdpe3k7n0uh03f9nqv8tsn4m0ndk2vvlxtxjus8xhrgfsmd7uygnmumkh0cqhzuwm8dewrvs28gmctdqzwznthgwke05q7x9wz69wnp5tqqg5qhz7ya2gpeus3z5k3dce7m0xe4ynd0facmt6ww0a4t78z7fm2p92kkc4mudzje3e26xy2dk9a8qnmm2k5jvqe937d8yllh474r9esqslruhy";
const ISSUER = "0335050f6ddeead351e993a8debefe9a42799792bf297b7c598ac2ccb5bdfeb8fa";
const SOMEONE_ELSE = "036af96fe05a78128db174e8565ad91981b8b53bd2087c568118ea569aa3e027ee";

test("the signer of a real Fiber invoice is recovered from the string alone", () => {
  assert.equal(recoverInvoiceSigner(INVOICE).signer, ISSUER);
  assert.equal(invoiceSignedBy(INVOICE, ISSUER), true);
  assert.equal(invoiceSignedBy(INVOICE, "0x" + ISSUER), true);
});

test("an invoice is not attributed to a different key", () => {
  assert.equal(invoiceSignedBy(INVOICE, SOMEONE_ELSE), false);
});

test("a tampered or malformed invoice has no signer", () => {
  const flipped = INVOICE.slice(0, 40) + (INVOICE[40] === "q" ? "p" : "q") + INVOICE.slice(41);
  assert.equal(recoverInvoiceSigner(flipped).signer, null);
  assert.equal(recoverInvoiceSigner("hello").signer, null);
  assert.equal(recoverInvoiceSigner("").signer, null);
});
