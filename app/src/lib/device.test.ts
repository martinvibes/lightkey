import assert from "node:assert/strict";
import { test } from "node:test";
import { enterCode, isLit, remainingMs, skipDays, type Kit } from "./device";
import { generateAddTimeToken } from "./openpaygo";

const DAY = 24 * 60 * 60 * 1000;
const keys = { secretKeyHex: "bc41ec9530f6dac86b1a29ab82edc5fb", startingCode: 516959010 };

function freshKit(): Kit {
  return { serial: "SH-000001", name: "Test kit", ...keys, count: 0, usedCounts: [], activeUntil: 0, unlocked: false, clockOffsetMs: 0 };
}

test("issuer codes match the OpenPAYGO reference implementation", () => {
  // Same key, starting code and counts as the Python reference library (openpaygo 0.8.1).
  assert.deepEqual(generateAddTimeToken(keys, 1, 3), { code: "518143013", count: 2 });
  assert.deepEqual(generateAddTimeToken(keys, 2, 7), { code: "691836017", count: 4 });
  assert.deepEqual(generateAddTimeToken(keys, 4, 1), { code: "786123011", count: 6 });
});

test("a paid code adds its days and lights the kit", () => {
  const sale = generateAddTimeToken(keys, 0, 3);
  const { kit, result } = enterCode(freshKit(), sale.code);
  assert.equal(result.ok, true);
  assert.equal(isLit(kit), true);
  assert.ok(Math.abs(remainingMs(kit) - 3 * DAY) < 2000);
});

test("codes can be entered out of order, each one only once", () => {
  const first = generateAddTimeToken(keys, 0, 3);
  const second = generateAddTimeToken(keys, first.count, 7);
  let kit = freshKit();
  let step = enterCode(kit, second.code);
  assert.equal(step.result.ok, true);
  kit = step.kit;
  step = enterCode(kit, first.code);
  assert.equal(step.result.ok, true);
  kit = step.kit;
  assert.ok(Math.abs(remainingMs(kit) - 10 * DAY) < 2000);

  const replay = enterCode(kit, first.code);
  assert.equal(replay.result.ok, false);
  assert.equal(!replay.result.ok && replay.result.reason, "used");
  assert.equal(replay.kit, kit, "a rejected code leaves the kit untouched");
});

test("a guessed code and another kit's code are rejected", () => {
  const otherKit = generateAddTimeToken({ secretKeyHex: "00112233445566778899aabbccddeeff", startingCode: 123456789 }, 0, 30);
  for (const code of ["123456789", otherKit.code, "12345"]) {
    const { result } = enterCode(freshKit(), code);
    assert.equal(result.ok, false, code);
  }
});

test("credit runs out when the kit's clock passes it", () => {
  const sale = generateAddTimeToken(keys, 0, 1);
  const { kit } = enterCode(freshKit(), sale.code);
  assert.equal(isLit(skipDays(kit, 1)), false);
});

test("a withdrawn quote's counter can be reused without confusing the kit", () => {
  // The issuer quoted 30 days at count 2, withdrew it unpaid, then sold 1 day at the same count.
  const withdrawn = generateAddTimeToken(keys, 0, 30);
  const sold = generateAddTimeToken(keys, 0, 1);
  assert.equal(withdrawn.count, sold.count);
  assert.notEqual(withdrawn.code, sold.code);
  const { kit, result } = enterCode(freshKit(), sold.code);
  assert.equal(result.ok, true);
  assert.ok(Math.abs(remainingMs(kit) - DAY) < 2000);
});
