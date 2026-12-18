"use client";

import { useState } from "react";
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
  const { state, serial, onSerialChange, days, onDaysChange, phase, result, error, onSell, onTypeOnKit, kitSerial } = props;
  const symbol = state?.catalog.asset.symbol ?? "";
  const decimals = state?.catalog.asset.decimals ?? 8;
  const plan = state?.catalog.plans.find((p) => p.days === days);
  const money = (amount: string) => `${formatUnits(amount, decimals)} ${symbol}`;
  const paying = phase === "paying";

  // The last sale's outcome stays on screen until the agent goes back to sell another.
  const outcome: PurchaseResult | string | null = error ?? result;
  const [dismissed, setDismissed] = useState<PurchaseResult | string | null>(null);
  const showOutcome = outcome !== null && !paying && dismissed !== outcome;
  const back = () => setDismissed(outcome);

  return (
    <div className="phone">
      <div className="phone-screen">
        <span className="island" aria-hidden="true" />

        <div className="row between">
          <span className="label">Float</span>
          <span className="small text-faint">{state ? state.catalog.issuer.name : "Connecting"}</span>
        </div>
        <p className="float">
          {state ? formatUnits(state.float, decimals) : "0.00"} <span className="unit">{symbol}</span>
        </p>

        {showOutcome ? (
          <div className="phone-out" aria-live="polite">
            {typeof outcome === "string" ? (
              <Trouble title="The sale did not start" body={outcome} onBack={back} />
            ) : (
              <Outcome result={outcome} money={money} onTypeOnKit={onTypeOnKit} canType={outcome.serial === kitSerial} onBack={back} />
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
                onChange={(event) => onSerialChange(event.target.value.toUpperCase())}
                placeholder="SH-000000"
                autoComplete="off"
                spellCheck={false}
                className="input"
              />
              {kitSerial && serial !== kitSerial && (
                <button type="button" onClick={() => onSerialChange(kitSerial)} className="textlink">
                  Use the kit on this page
                </button>
              )}
            </div>

            <fieldset>
              <legend className="label mb-2">Days of light</legend>
              <div className="plans">
                {(state?.catalog.plans ?? []).map((p) => (
                  <label key={p.days}>
                    <input type="radio" name="days" value={p.days} checked={p.days === days} onChange={() => onDaysChange(p.days)} className="sr-only" />
                    <b>{p.days}</b>
                    <span>{formatUnits(p.amount, decimals, 0)}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <button type="submit" disabled={!state || !plan || !serial || paying} className="btn big block">
              {paying ? (
                "Paying…"
              ) : plan ? (
                `Sell ${daysLabel(days)} for ${money(plan.amount)}`
              ) : (
                "Sell"
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function Trouble({ title, body, foot, onBack }: { title: string; body?: string; foot?: string; onBack: () => void }) {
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

function Outcome(props: { result: PurchaseResult; money: (a: string) => string; onTypeOnKit: (code: string) => void; canType: boolean; onBack: () => void }) {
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
            {daysLabel(result.days)} of light. Paid in {result.receipt.settledMs} ms, {money(result.receipt.fee)} route fee.
          </p>
        </div>
        <div className="acts">
          {canType ? (
            <button type="button" onClick={() => onTypeOnKit(code)} className="btn big block">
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

  if (result.status === "pending") return <Trouble title="Payment still in transit" body={result.error} onBack={onBack} />;

  const failed = result.checks.filter((c) => !c.ok).map((c) => c.label);
  return (
    <Trouble
      title={result.status === "refused" ? "Invoice refused, nothing paid" : "No code, no charge"}
      body={result.status === "refused" && failed.length ? `Failed: ${failed.join("; ")}.` : result.error}
      foot={result.float.before === result.float.after ? `Float unchanged at ${money(result.float.after)}.` : `Float is now ${money(result.float.after)}.`}
      onBack={onBack}
    />
  );
}
