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
  onSkipDay: () => void;
  onNewKit: () => void;
  busy: boolean;
};

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"] as const;

export function Lamp({ lit }: { lit: boolean }) {
  return (
    <svg viewBox="0 0 120 150" className="mx-auto h-36 w-28" data-lit={lit} role="img" aria-label={lit ? "The lamp is on" : "The lamp is off"}>
      <defs>
        <radialGradient id="halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffc94a" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#ffc94a" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="lamp-halo" cx="60" cy="92" r="58" fill="url(#halo)" />
      <line x1="60" y1="0" x2="60" y2="36" stroke="#6f6eb6" strokeWidth="2.5" />
      <rect x="47" y="34" width="26" height="20" rx="4" fill="#8a89c8" />
      <path className="lamp-glass" d="M60 52c-21 0-34 15-34 33 0 13 7 22 14 29 4 4 6 8 6 13h28c0-5 2-9 6-13 7-7 14-16 14-29 0-18-13-33-34-33z" />
      <rect x="46" y="127" width="28" height="6" rx="3" fill="#8a89c8" />
      <path d="M50 96q10 -14 20 0" fill="none" stroke={lit ? "#a86a00" : "#5b5aa6"} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export default function SolarKit({ kit, onKitChange, entry, onEntryChange, submitSignal, onSkipDay, onNewKit, busy }: Props) {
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
    <div>
      <Lamp lit={lit} />

      <div
        className="kit-body mx-auto mt-1 w-full max-w-[19rem] p-4 outline-offset-4"
        tabIndex={0}
        onKeyDown={onKeyDown}
        aria-label="Solar kit keypad. Type digits, press Enter to submit."
      >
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
              className={`key ${key === "#" ? "key-enter" : ""} flex h-12 flex-col items-center justify-center text-xl font-semibold`}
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

      <div className="mx-auto mt-4 flex max-w-[19rem] flex-wrap gap-2 text-sm">
        <button
          type="button"
          onClick={onSkipDay}
          disabled={!kit}
          className="rounded-full border border-line px-3 py-1.5 text-mist hover:border-mist hover:text-paper disabled:opacity-40"
        >
          Skip one day on the kit
        </button>
        <button
          type="button"
          onClick={onNewKit}
          disabled={busy}
          className="rounded-full border border-line px-3 py-1.5 text-mist hover:border-mist hover:text-paper disabled:opacity-40"
        >
          Unbox a new kit
        </button>
      </div>
    </div>
  );
}
