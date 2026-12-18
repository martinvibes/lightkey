import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import { bytesToHex, decodePreimage, encodePreimage, groupCode, preimageMatchesHash, sha256 } from "./preimage";

test("sha256 matches Node's implementation across block boundaries", () => {
  for (const length of [0, 1, 31, 32, 55, 56, 57, 63, 64, 65, 119, 120, 1000]) {
    const data = randomBytes(length);
    assert.equal(bytesToHex(sha256(data)), "0x" + createHash("sha256").update(data).digest("hex"), `length ${length}`);
  }
});

test("a code survives the trip through a preimage, leading zeros included", () => {
  for (const code of ["518143013", "000000042", "999999999"]) {
    const preimage = encodePreimage(code, randomBytes(27));
    assert.equal(preimage.length, 32);
    assert.deepEqual(decodePreimage(bytesToHex(preimage)), { version: 1, code });
  }
});

test("the same code never produces the same preimage twice", () => {
  const a = bytesToHex(encodePreimage("518143013", randomBytes(27)));
  const b = bytesToHex(encodePreimage("518143013", randomBytes(27)));
  assert.notEqual(a, b);
  assert.notEqual(bytesToHex(sha256(encodePreimage("518143013", randomBytes(27)))), bytesToHex(sha256(encodePreimage("518143013", randomBytes(27)))));
});

test("malformed codes and short random tails are refused", () => {
  assert.throws(() => encodePreimage("12345678", randomBytes(27)));
  assert.throws(() => encodePreimage("12345678a", randomBytes(27)));
  assert.throws(() => encodePreimage("518143013", randomBytes(16)));
});

test("foreign preimages are refused", () => {
  assert.throws(() => decodePreimage("0x02" + "00".repeat(31)), /version/);
  assert.throws(() => decodePreimage("0x01ffffffff" + "00".repeat(27)), /9-digit/);
  assert.throws(() => decodePreimage("0x0100"), /32 bytes/);
});

test("preimageMatchesHash accepts the right secret and rejects another", async () => {
  const preimage = encodePreimage("518143013", randomBytes(27));
  const hash = bytesToHex(sha256(preimage));
  assert.equal(await preimageMatchesHash(bytesToHex(preimage), hash), true);
  assert.equal(await preimageMatchesHash(bytesToHex(encodePreimage("518143013", randomBytes(27))), hash), false);
});

test("codes are grouped in threes for reading aloud", () => {
  assert.equal(groupCode("518143013"), "518 143 013");
});
