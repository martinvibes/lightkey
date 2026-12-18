/**
 * The simulated solar kit. Everything here runs in the browser with no network
 * call: the kit holds its own key and counters, exactly like OpenPAYGO
 * firmware, and decides on its own whether a typed code is good.
 */
import { decodeToken } from "./openpaygo";

const DAY_MS = 24 * 60 * 60 * 1000;
const STORAGE_KEY = "lightkey.kit.v1";

export type Kit = {
  serial: string;
  name: string;
  secretKeyHex: string;
  startingCode: number;
  /** Highest OpenPAYGO count this kit has accepted. */
  count: number;
  usedCounts: number[];
  /** Kit clock time at which credit runs out. */
  activeUntil: number;
  /** Set by an "unlock forever" token. */
  unlocked: boolean;
  /** Demo only: how far the kit's clock has been pushed forward. */
  clockOffsetMs: number;
};

export type EntryResult =
  | { ok: true; message: string; days: number | null }
  | { ok: false; message: string; reason: "invalid" | "used" | "length" };

export function kitNow(kit: Kit): number {
  return Date.now() + kit.clockOffsetMs;
}

export function isLit(kit: Kit): boolean {
  return kit.unlocked || kit.activeUntil > kitNow(kit);
}

export function remainingMs(kit: Kit): number {
  return Math.max(0, kit.activeUntil - kitNow(kit));
}

export function formatRemaining(ms: number): string {
  const totalMinutes = Math.ceil(ms / 60000);
  const d = Math.floor(totalMinutes / 1440);
  const h = Math.floor((totalMinutes % 1440) / 60);
  const m = totalMinutes % 60;
  return d > 0 ? `${d}d ${String(h).padStart(2, "0")}h` : `${h}h ${String(m).padStart(2, "0")}m`;
}

/** Applies a typed code to the kit. Returns the new kit state and what the display should say. */
export function enterCode(kit: Kit, code: string): { kit: Kit; result: EntryResult } {
  if (!/^\d{9}$/.test(code)) {
    return { kit, result: { ok: false, reason: "length", message: "NEED 9 DIGITS" } };
  }
  const decoded = decodeToken({ secretKeyHex: kit.secretKeyHex, startingCode: kit.startingCode }, code, kit.count, kit.usedCounts);
  if (!decoded.ok) {
    return {
      kit,
      result: decoded.reason === "used"
        ? { ok: false, reason: "used", message: "CODE ALREADY USED" }
        : { ok: false, reason: "invalid", message: "WRONG CODE" },
    };
  }
  const next: Kit = { ...kit, count: Math.max(kit.count, decoded.count), usedCounts: decoded.usedCounts };
  const now = kitNow(kit);
  if (decoded.kind === "unlock") {
    return { kit: { ...next, unlocked: true }, result: { ok: true, days: null, message: "UNLOCKED FOR GOOD" } };
  }
  if (decoded.kind === "set") {
    next.activeUntil = now + decoded.days * DAY_MS;
  } else {
    next.activeUntil = Math.max(now, kit.activeUntil) + decoded.days * DAY_MS;
  }
  return { kit: next, result: { ok: true, days: decoded.days, message: `+${decoded.days} DAY${decoded.days === 1 ? "" : "S"}` } };
}

export function skipDays(kit: Kit, days: number): Kit {
  return { ...kit, clockOffsetMs: kit.clockOffsetMs + days * DAY_MS };
}

export function loadKit(): Kit | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Kit) : null;
  } catch {
    return null;
  }
}

export function saveKit(kit: Kit) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(kit));
  } catch {
    // Private mode: the kit simply forgets its state on reload.
  }
}

/** Asks the issuer to register a fresh kit and returns it with its factory keys. */
export async function unboxKit(): Promise<Kit> {
  const res = await fetch("/api/issuer/devices", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name: "Solar home kit" }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? "Could not register a new kit.");
  const kit: Kit = {
    serial: body.serial,
    name: body.name,
    secretKeyHex: body.secretKeyHex,
    startingCode: body.startingCode,
    count: 0,
    usedCounts: [],
    activeUntil: 0,
    unlocked: false,
    clockOffsetMs: 0,
  };
  saveKit(kit);
  return kit;
}
