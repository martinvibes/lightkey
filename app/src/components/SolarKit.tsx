"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { enterCode, formatRemaining, isLit, remainingMs, type EntryResult, type Kit } from "@/lib/device";
import { groupCode } from "@/lib/preimage";

type Props = {
  kit: Kit | null;
  onKitChange: (kit: Kit) => void;
  /** Digits currently typed on the keypad. Owned by the parent so the demo shortcut can type for you. */
  entry: string;
  onEntryChange: (entry: string) => void;
  /** Bumped by the parent to press the enter key programmatically. */
  submitSignal: number;
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;

/** A bare bulb on a cord, the way a solar kit's lamp hangs in a room. */
export function Lamp({ lit }: { lit: boolean }) {
  return (
    <div className="pendant" data-lit={lit}>
      <span className="cord" aria-hidden="true" />
      <svg viewBox="0 0 120 160" role="img" aria-label={lit ? "The lamp is on" : "The lamp is off"}>
        <defs>
          <radialGradient id="bulb-light" cx="50%" cy="56%" r="56%">
            <stop offset="0%" stopColor="#fffdf2" />
            <stop offset="38%" stopColor="#ffe6a3" />
            <stop offset="78%" stopColor="#ffc24d" />
            <stop offset="100%" stopColor="#f2a32a" />
          </radialGradient>
        </defs>
        <rect x="46" y="0" width="28" height="27" rx="5" fill="#2b2a27" />
        <path d="M46 9h28M46 17h28" stroke="#0b0b0a" strokeWidth="1.5" />
        <path className="bulb-glass" strokeWidth="1.5" d="M48 27C48 47 22 55 22 87a38 38 0 0 0 76 0C98 55 72 47 72 27Z" />
        <path className="bulb-on" fill="url(#bulb-light)" d="M48 27C48 47 22 55 22 87a38 38 0 0 0 76 0C98 55 72 47 72 27Z" />
        <path className="bulb-wire" fill="none" strokeWidth="1.5" strokeLinecap="round" d="M54 28 50 78q5-12 10 0t10 0L66 28" />
      </svg>
    </div>
  );
}

export default function SolarKit({ kit, onKitChange, entry, onEntryChange, submitSignal }: Props) {
  const [message, setMessage] = useState<EntryResult | null>(null);
  const [, setTick] = useState(0);
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The countdown on the display.
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const flash = useCallback((result: EntryResult) => {
    setMessage(result);
    if (messageTimer.current) clearTimeout(messageTimer.current);
    messageTimer.current = setTimeout(() => setMessage(null), 2600);
  }, []);

  const submit = useCallback(() => {
    if (!kit) return;
    const { kit: next, result } = enterCode(kit, entry);
    onEntryChange("");
    flash(result);
    if (result.ok) onKitChange(next);
  }, [kit, entry, onEntryChange, onKitChange, flash]);

  // Lets the parent's "type it for me" shortcut press enter.
  const lastSignal = useRef(submitSignal);
  useEffect(() => {
    if (submitSignal !== lastSignal.current) {
      lastSignal.current = submitSignal;
      submit();
    }
  }, [submitSignal, submit]);

  const press = useCallback(
    (key: string) => {
      if (key === "#") return submit();
      setMessage(null);
      if (key === "*") return onEntryChange("");
      if (key === "back") return onEntryChange(entry.slice(0, -1));
      if (entry.length < 9) onEntryChange(entry + key);
    },
    [entry, onEntryChange, submit],
  );

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (/^\d$/.test(event.key)) press(event.key);
    else if (event.key === "Enter") press("#");
    else if (event.key === "Backspace") press("back");
    else if (event.key === "Escape") press("*");
    else return;
    event.preventDefault();
  };

  const lit = kit ? isLit(kit) : false;
  // The key for the last digit entered dips, whether a finger or the demo shortcut pressed it.
  // Two identical animations take turns so that the same digit twice in a row dips twice.
  const tapped = entry.slice(-1);
  const tap = entry.length % 2 ? "tap-a" : "tap-b";
  const main = message
    ? message.message
    : entry
      ? groupCode(entry.padEnd(9, "_"))
      : !kit
        ? "STARTING"
        : kit.unlocked
          ? "UNLOCKED"
          : lit
            ? formatRemaining(remainingMs(kit))
            : "ENTER CODE";

  return (
    <>
      <Lamp lit={lit} />

      <div className="kit-body w-full max-w-[19rem] p-4 outline-offset-4" tabIndex={0} onKeyDown={onKeyDown} aria-label="Solar kit keypad. Type digits, press Enter to submit.">
        <div className="lcd px-3 py-2" data-tone={message && !message.ok ? "bad" : "ok"} aria-live="polite">
          <div className="flex justify-between text-lg leading-none opacity-80">
            <span>{kit?.serial ?? "-- ------"}</span>
            <span>{lit ? "CREDIT" : "LOCKED"}</span>
          </div>
          <div className="mt-1 text-[2.1rem] leading-none whitespace-nowrap">{main}</div>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={`key ${key === "#" ? "key-enter" : ""} ${key === tapped ? tap : ""} flex h-12 flex-col items-center justify-center text-xl font-semibold`}
              onClick={() => press(key)}
              aria-label={key === "*" ? "Clear" : key === "#" ? "Enter code" : key}
            >
              <span className="leading-none">{key}</span>
              {key === "*" && <span className="text-[0.62rem] leading-none font-normal opacity-70">clear</span>}
              {key === "#" && <span className="text-[0.62rem] leading-none font-normal opacity-80">enter</span>}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
