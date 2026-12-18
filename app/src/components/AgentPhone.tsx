"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { daysLabel, formatUnits } from "@/lib/format";
import { groupCode } from "@/lib/preimage";
import type { AgentState, Phase, PurchaseResult } from "@/lib/types";

type Props = {
  state: AgentState | null;
  serial: string;
  onSerialChange: (serial: string) => void;
  days: number;
  onDaysChange: (days: number) => void;
  phase: Phase;
  result: PurchaseResult | null;
  error: string | null;
  onSell: () => void;
  onTypeOnKit: (code: string) => void;
  kitSerial: string | null;
};

/**
 * The agent's phone. It has two screens: the sale, and what came of it. Only one is ever on
 * show, so the phone never grows a pile of notices.
 */
export default function AgentPhone(props: Props) {
  const {
    state,
    serial,
    onSerialChange,
    days,
    onDaysChange,
    phase,
    result,
    error,
    onSell,
    onTypeOnKit,
    kitSerial,
  } = props;
  const symbol = state?.catalog.asset.symbol ?? "";
  const decimals = state?.catalog.asset.decimals ?? 8;
  const plan = state?.catalog.plans.find((p) => p.days === days);
  const money = (amount: string) =>
    `${formatUnits(amount, decimals)} ${symbol}`;
  const paying = phase === "paying";
  const float = useCounted(state ? Number(state.float) : null);
  const time = useSyncExternalStore(tickMinute, clockNow, clockUnknown);

  // The last sale's outcome stays on screen until the agent goes back to sell another.
  const outcome: PurchaseResult | string | null = error ?? result;
  const [dismissed, setDismissed] = useState<PurchaseResult | string | null>(
    null,
  );
  const showOutcome = outcome !== null && !paying && dismissed !== outcome;
  const back = () => setDismissed(outcome);

  return (
    <div className="phone">
      <div className="phone-screen">
        <div className="phone-bar" aria-hidden="true">
          <span>{time}</span>
          <span className="island" />
          <svg viewBox="0 0 46 12" width="46" height="12">
            <path
              d="M1 8.5v3M5 6.5v5M9 4v7.5M13 1.5v10"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <rect
              x="22.6"
              y="1.1"
              width="19.8"
              height="9.8"
              rx="3"
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.5"
              strokeWidth="1.2"
            />
            <rect
              x="24.4"
              y="2.9"
              width="13"
              height="6.2"
              rx="1.6"
              fill="currentColor"
            />
            <path
              d="M44.2 4.4v3.2"
              stroke="currentColor"
              strokeOpacity="0.5"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <div className="phone-head">
          <div className="row between">
            <span className="label">Float</span>
            <span className="small text-faint">
              {state ? state.catalog.issuer.name : "Connecting"}
            </span>
          </div>
          <p className="float">
            {state ? formatUnits(String(float), decimals) : "0.00"}{" "}
            <span className="unit">{symbol}</span>
          </p>
        </div>

        <div className="phone-sheet">
          {showOutcome ? (
            <div className="phone-out" aria-live="polite">
              {typeof outcome === "string" ? (
                <Trouble
                  title="The sale did not start"
                  body={outcome}
                  onBack={back}
                />
              ) : (
                <Outcome
                  result={outcome}
                  money={money}
                  onTypeOnKit={onTypeOnKit}
                  canType={outcome.serial === kitSerial}
                  onBack={back}
                />
              )}
            </div>
          ) : (
            <form
              className="phone-form"
              onSubmit={(event) => {
                event.preventDefault();
                setDismissed(null);
                onSell();
              }}
            >
              <div className="field">
                <label htmlFor="serial" className="label">
                  Kit serial
                </label>
                <input
                  id="serial"
                  value={serial}
                  onChange={(event) =>
                    onSerialChange(event.target.value.toUpperCase())
                  }
                  placeholder="SH-000000"
                  autoComplete="off"
                  spellCheck={false}
                  className="input"
                />
                {kitSerial && serial !== kitSerial && (
                  <button
                    type="button"
                    onClick={() => onSerialChange(kitSerial)}
                    className="textlink"
                  >
                    Use the kit on this page
                  </button>
                )}
              </div>

              <fieldset>
                <legend className="label mb-2">Days of light</legend>
                <div className="plans">
                  {(state?.catalog.plans ?? []).map((p) => (
                    <label key={p.days}>
                      <input
                        type="radio"
                        name="days"
                        value={p.days}
                        checked={p.days === days}
                        onChange={() => onDaysChange(p.days)}
                        className="sr-only"
                      />
                      <b aria-hidden="true">{p.days}</b>
                      <span className="sr-only">
                        {daysLabel(p.days)} for {money(p.amount)}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={!state || !plan || !serial || paying}
                className="btn big block"
              >
                {paying
                  ? "Paying…"
                  : plan
                    ? `Sell ${daysLabel(days)} for ${money(plan.amount)}`
                    : "Sell"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

/** The phone's own clock, so the status bar is not a painted-on 9:41. */
const tickMinute = (onTick: () => void) => {
  const id = setInterval(onTick, 5000);
  return () => clearInterval(id);
};
const clockNow = () =>
  new Date().toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
const clockUnknown = () => "";

/** The float counts to its new value when a sale takes money out of it. */
function useCounted(target: number | null): number {
  const [seen, setSeen] = useState(target);
  const [run, setRun] = useState<{ from: number; to: number } | null>(null);
  const [value, setValue] = useState<number | null>(null);

  if (target !== seen) {
    setSeen(target);
    setRun(
      seen !== null && target !== null ? { from: seen, to: target } : null,
    );
    setValue(null);
  }

  useEffect(() => {
    if (!run) return;
    let frame = 0;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frame = requestAnimationFrame(() => setValue(run.to));
      return () => cancelAnimationFrame(frame);
    }
    const began = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / 900);
      setValue(
        Math.round(run.from + (run.to - run.from) * (1 - Math.pow(1 - t, 3))),
      );
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run]);

  if (target === null) return 0;
  return run && run.to === target ? (value ?? run.from) : target;
}

function Trouble({
  title,
  body,
  foot,
  onBack,
}: {
  title: string;
  body?: string;
  foot?: string;
  onBack: () => void;
}) {
  return (
    <>
      <div className="mid arrive">
        <h3>{title}</h3>
        {body && <p className="text-muted">{body}</p>}
        {foot && <p className="small text-faint">{foot}</p>}
      </div>
      <div className="acts">
        <button type="button" onClick={onBack} className="btn big block plain">
          Back
        </button>
      </div>
    </>
  );
}

function Outcome(props: {
  result: PurchaseResult;
  money: (a: string) => string;
  onTypeOnKit: (code: string) => void;
  canType: boolean;
  onBack: () => void;
}) {
  const { result, money, onTypeOnKit, canType, onBack } = props;
  const [copied, setCopied] = useState(false);

  if (result.status === "paid" && result.code && result.receipt) {
    const code = result.code;
    return (
      <>
        <div className="mid arrive">
          <span className="label">Code for {result.serial}</span>
          <p className="code surface select-all">{groupCode(code)}</p>
          <p className="small text-muted">
            {daysLabel(result.days)} of light. Paid in{" "}
            {result.receipt.settledMs} ms, {money(result.receipt.fee)} route
            fee.
          </p>
        </div>
        <div className="acts">
          {canType ? (
            <button
              type="button"
              onClick={() => onTypeOnKit(code)}
              className="btn big block"
            >
              Type it on the kit
            </button>
          ) : null}
          <div className="row" style={{ gap: 22 }}>
            <button
              type="button"
              className="textlink"
              onClick={() => {
                void navigator.clipboard?.writeText(code);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy code"}
            </button>
            <button type="button" className="textlink" onClick={onBack}>
              Sell another
            </button>
          </div>
        </div>
      </>
    );
  }

  if (result.status === "pending")
    return (
      <Trouble
        title="Payment still in transit"
        body={result.error}
        onBack={onBack}
      />
    );

  const failed = result.checks.filter((c) => !c.ok).map((c) => c.label);
  return (
    <Trouble
      title={
        result.status === "refused"
          ? "Invoice refused, nothing paid"
          : "No code, no charge"
      }
      body={
        result.status === "refused" && failed.length
          ? `Failed: ${failed.join("; ")}.`
          : result.error
      }
      foot={
        result.float.before === result.float.after
          ? `Float unchanged at ${money(result.float.after)}.`
          : `Float is now ${money(result.float.after)}.`
      }
      onBack={onBack}
    />
  );
}
