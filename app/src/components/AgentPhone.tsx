"use client";

import { useState } from "react";
import { daysLabel, formatUnits, timeAgo } from "@/lib/format";
import { groupCode } from "@/lib/preimage";
import type { AgentState, Phase, PurchaseResult } from "@/lib/types";
import { Arrow } from "./ui";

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

export default function AgentPhone(props: Props) {
  const { state, serial, onSerialChange, days, onDaysChange, phase, result, error, onSell, onTypeOnKit, kitSerial } = props;
  const symbol = state?.catalog.asset.symbol ?? "";
  const decimals = state?.catalog.asset.decimals ?? 8;
  const plan = state?.catalog.plans.find((p) => p.days === days);
  const money = (amount: string) => `${formatUnits(amount, decimals)} ${symbol}`;
  const paying = phase === "paying";
  const retail = plan ? (BigInt(plan.amount) * BigInt(100 + (state?.catalog.suggestedMarginPct ?? 0))) / BigInt(100) : null;

  return (
    <div className="sheet">
      <div className="sheet-head">
        <span className="kicker">The agent&rsquo;s phone</span>
        <span className="pill slim max-w-[11rem] overflow-hidden text-ellipsis">{state ? state.catalog.issuer.name : "Connecting"}</span>
      </div>

      <div className="sheet-pad stack" style={{ gap: 24 }}>
        <div>
          <span className="label">Your float</span>
          <p className="float">
            {state ? formatUnits(state.float, decimals) : "0.00"} <span className="unit">{symbol}</span>
          </p>
        </div>

        <form
          className="stack"
          style={{ gap: 18 }}
          onSubmit={(event) => {
            event.preventDefault();
            onSell();
          }}
        >
          <div className="field">
            <label htmlFor="serial" className="label">
              Serial number on the kit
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
                Use the kit on this page ({kitSerial})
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
                  <span>
                    {formatUnits(p.amount, decimals, 0)} {symbol}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="stack" style={{ gap: 10 }}>
            <button type="submit" disabled={!state || !plan || !serial || paying} className="btn big block">
              {paying ? (
                "Paying the solar company…"
              ) : plan ? (
                <>
                  Sell {daysLabel(days)} for {money(plan.amount)} <Arrow />
                </>
              ) : (
                "Sell"
              )}
            </button>
            {retail !== null && (
              <p className="hint">
                Take the customer&rsquo;s cash first. Suggested price {money(retail.toString())}, so you keep {state?.catalog.suggestedMarginPct}%.
              </p>
            )}
          </div>
        </form>

        <div aria-live="polite" className="empty:hidden">
          {error && phase !== "paying" && (
            <div className="note refuse arrive">
              <b>The sale did not start</b>
              <p className="small mt-1">{error}</p>
            </div>
          )}

          {result && phase !== "paying" && !error && (
            <Outcome key={result.receipt?.paymentHash ?? result.status} result={result} money={money} onTypeOnKit={onTypeOnKit} canType={result.serial === kitSerial} />
          )}
        </div>

        {state && state.purchases.length > 0 && (
          <div>
            <span className="label">Recent sales</span>
            <ul className="plain-list small mt-1">
              {state.purchases.slice(0, 4).map((p) => (
                <li key={p.paymentHash} className="flex items-center justify-between gap-3" style={{ padding: "9px 0" }}>
                  <span className="min-w-0 text-ink">
                    {p.serial}, {daysLabel(p.days)}
                    <span className="block text-xs text-faint">{timeAgo(p.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 whitespace-nowrap ${p.status === "paid" ? "code sm" : ""}`}>
                    {p.status === "paid" && p.code ? groupCode(p.code) : p.status === "failed" ? "not charged" : p.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function Outcome({ result, money, onTypeOnKit, canType }: { result: PurchaseResult; money: (a: string) => string; onTypeOnKit: (code: string) => void; canType: boolean }) {
  const [copied, setCopied] = useState(false);

  if (result.status === "paid" && result.code && result.receipt) {
    const code = result.code;
    const spent = BigInt(result.float.before) - BigInt(result.float.after);
    return (
      <div className="envelope arrive">
        <span className="label">
          Code for {result.serial}, {daysLabel(result.days)}
        </span>
        <p className="code surface mt-3 select-all">{groupCode(code)}</p>
        <p className="small mt-3 text-muted">
          Paid in {result.receipt.settledMs} ms. {money(spent.toString())} left your float, {money(result.receipt.fee)} of it the route fee.
        </p>
        <div className="row mt-4">
          {canType && (
            <button type="button" onClick={() => onTypeOnKit(code)} className="btn slim">
              Type it on the kit
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(code);
              setCopied(true);
            }}
            className="btn slim plain"
          >
            {copied ? "Copied" : "Copy code"}
          </button>
        </div>
        {canType && <p className="hint mt-3">The shortcut only saves you typing. A real kit has no connection: someone reads the code out and keys it in.</p>}
      </div>
    );
  }

  if (result.status === "pending") {
    return (
      <div className="note arrive">
        <b>Payment still in transit</b>
        <p className="small mt-1">{result.error}</p>
      </div>
    );
  }

  return (
    <div className="note refuse arrive">
      <b>{result.status === "refused" ? "Invoice refused, nothing paid" : "No code, no charge"}</b>
      <p className="small mt-1">{result.error}</p>
      {result.status === "refused" && (
        <ul className="small mt-2 list-disc pl-5">
          {result.checks
            .filter((c) => !c.ok)
            .map((c) => (
              <li key={c.label}>Failed: {c.label}</li>
            ))}
        </ul>
      )}
      <p className="small mt-2 text-muted">
        {result.float.before === result.float.after ? `Float unchanged at ${money(result.float.after)}.` : `Float is now ${money(result.float.after)}.`}
      </p>
    </div>
  );
}
