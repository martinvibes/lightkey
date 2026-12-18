/**
 * Thin typed wrapper around EnAccess's OpenPAYGO-js (MIT), the same token
 * algorithm that runs in OpenPAYGO firmware. LightKey does not change the
 * token format: a device that accepts OpenPAYGO codes today accepts these.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const lib = require("openpaygo") as {
  Encoder: new () => {
    generateToken(args: {
      tokenType: number;
      secretKeyHex: string;
      count: number;
      startingCode: number;
      value: number;
      restrictDigitSet: boolean;
      extendToken: boolean;
    }): { finalToken: string; newCount: number };
  };
  Decoder: new () => {
    decodeToken(args: {
      token: string;
      secretKeyHex: string;
      count: number;
      usedCounts: number[];
      startingCode: number;
      restrictedDigitSet: boolean;
    }): { value?: number; tokenType: number; count?: number; updatedCounts?: number[] };
  };
};

export const TokenType = {
  ADD_TIME: 1,
  SET_TIME: 2,
  DISABLE_PAYG: 3,
  COUNTER_SYNC: 4,
  INVALID: 10,
  ALREADY_USED: 11,
} as const;

/** Largest number of days a single 9-digit token can carry. */
export const MAX_DAYS = 995;

export type DeviceKeys = { secretKeyHex: string; startingCode: number };

/**
 * Issuer side: the "add N days" token that follows `count`.
 * Only add-time tokens are sold. A set-time token would invalidate earlier
 * codes a customer has paid for but not typed in yet.
 */
export function generateAddTimeToken(keys: DeviceKeys, count: number, days: number) {
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new Error("days must be between 1 and 995");
  const { finalToken, newCount } = new lib.Encoder().generateToken({
    tokenType: TokenType.ADD_TIME,
    secretKeyHex: keys.secretKeyHex,
    count,
    startingCode: keys.startingCode,
    value: days,
    restrictDigitSet: false,
    extendToken: false,
  });
  return { code: String(finalToken).padStart(9, "0"), count: newCount };
}

export type DecodeResult =
  | { ok: true; kind: "add" | "set"; days: number; count: number; usedCounts: number[] }
  | { ok: true; kind: "unlock"; count: number; usedCounts: number[] }
  | { ok: false; reason: "invalid" | "used" };

/** Device side: check a typed code against the device's own key and counters. No network. */
export function decodeToken(keys: DeviceKeys, code: string, count: number, usedCounts: number[]): DecodeResult {
  const out = new lib.Decoder().decodeToken({
    token: code,
    secretKeyHex: keys.secretKeyHex,
    count,
    usedCounts,
    startingCode: keys.startingCode,
    restrictedDigitSet: false,
  });
  if (out.tokenType === TokenType.ALREADY_USED) return { ok: false, reason: "used" };
  if (out.count === undefined || out.value === undefined) return { ok: false, reason: "invalid" };
  const usedAfter = out.updatedCounts ?? usedCounts;
  if (out.tokenType === TokenType.DISABLE_PAYG) return { ok: true, kind: "unlock", count: out.count, usedCounts: usedAfter };
  if (out.tokenType === TokenType.ADD_TIME) return { ok: true, kind: "add", days: out.value, count: out.count, usedCounts: usedAfter };
  if (out.tokenType === TokenType.SET_TIME) return { ok: true, kind: "set", days: out.value, count: out.count, usedCounts: usedAfter };
  return { ok: false, reason: "invalid" };
}
