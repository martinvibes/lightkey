"use client";

import { daysLabel, formatUnits, timeAgo } from "@/lib/format";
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

export default function AgentPhone(props: Props) {
  const { state, serial, onSerialChange, days, onDaysChange, phase, result, error, onSell, onTypeOnKit, kitSerial } = props;
  const symbol = state?.catalog.asset.symbol ?? "";
  const decimals = state?.catalog.asset.decimals ?? 8;
  const plan = state?.catalog.plans.find((p) => p.days === days);
  const money = (amount: string) => `${formatUnits(amount, decimals)} ${symbol}`;
  const paying = phase === "paying";
  const retail = plan ? (BigInt(plan.amount) * BigInt(100 + (state?.catalog.suggestedMarginPct ?? 0))) / BigInt(100) : null;

  return (
    <div className="mx-auto w-full max-w-[22rem] rounded-[2.2rem] border-2 border-line bg-night p-3 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)]">
      <div className="rounded-[1.6rem] bg-dusk p-5">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-mist">Your float</span>
          <span className="text-sm text-mist">{state ? state.catalog.issuer.name : "Connecting"}</span>
        </div>
        <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
          {state ? formatUnits(state.float, decimals) : "0.00"} <span className="text-lg font-medium text-mist">{symbol}</span>
        </p>

        <form
          className="mt-6"
          onSubmit={(event) => {
            event.preventDefault();
            onSell();
          }}
        >
          <label htmlFor="serial" className="block text-sm font-medium">
            Serial number on the kit
          </label>
          <input
            id="serial"
            value={serial}
            onChange={(event) => onSerialChange(event.target.value.toUpperCase())}
            placeholder="SH-000000"
            autoComplete="off"
            spellCheck={false}
            className="mt-1.5 w-full rounded-xl border border-line bg-night px-3.5 py-2.5 text-lg tracking-wide placeholder:text-line focus:border-lamp focus:outline-none"
          />
          {kitSerial && serial !== kitSerial && (
            <button type="button" onClick={() => onSerialChange(kitSerial)} className="mt-1.5 text-sm text-lamp underline underline-offset-4">
              Use the kit on this page ({kitSerial})
            </button>
          )}

          <fieldset className="mt-5">
            <legend className="text-sm font-medium">Days of light</legend>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {(state?.catalog.plans ?? []).map((p) => (
                <label
                  key={p.days}
                  className={`cursor-pointer rounded-xl border px-1 py-2 text-center transition-colors ${
                    p.days === days ? "border-lamp bg-lamp text-night" : "border-line hover:border-mist"
                  }`}
                >
                  <input type="radio" name="days" value={p.days} checked={p.days === days} onChange={() => onDaysChange(p.days)} className="sr-only" />
                  <span className="block text-xl leading-tight font-bold">{p.days}</span>
                  <span className={`block text-xs ${p.days === days ? "text-night/75" : "text-mist"}`}>{formatUnits(p.amount, decimals, 0)}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={!state || !plan || !serial || paying}
            className="mt-5 w-full rounded-xl bg-lamp px-4 py-3.5 text-lg font-bold text-night transition-transform hover:brightness-105 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paying ? "Paying the issuer…" : plan ? `Sell ${daysLabel(days)} for ${money(plan.amount)}` : "Sell"}
          </button>
          {retail !== null && (
            <p className="mt-2 text-sm text-mist">
              Take the customer&rsquo;s cash first. Suggested price {money(retail.toString())}, so you keep {state?.catalog.suggestedMarginPct}%.
            </p>
          )}
        </form>

        <div aria-live="polite" className="mt-5">
          {error && phase !== "paying" && (
            <div className="arrive rounded-xl border border-stop/60 p-4">
              <p className="font-bold text-stop">The sale did not start</p>
              <p className="mt-1 text-sm">{error}</p>
            </div>
          )}

          {result && phase !== "paying" && !error && <Outcome result={result} money={money} onTypeOnKit={onTypeOnKit} canType={result.serial === kitSerial} />}
        </div>

        {state && state.purchases.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <h3 className="text-sm font-medium text-mist">Recent sales</h3>
            <ul className="mt-2 space-y-1.5 text-sm">
              {state.purchases.slice(0, 4).map((p) => (
                <li key={p.paymentHash} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    {p.serial}, {daysLabel(p.days)}
                    <span className="block text-xs text-mist">{timeAgo(p.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 whitespace-nowrap ${p.status === "paid" ? "font-lcd text-xl leading-none text-lamp" : "text-mist"}`}>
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
  if (result.status === "paid" && result.code && result.receipt) {
    const spent = BigInt(result.float.before) - BigInt(result.float.after);
    return (
      <div className="arrive rounded-xl border border-lamp/70 p-4">
        <p className="text-sm text-mist">
          Code for {result.serial}, {daysLabel(result.days)}
        </p>
        <p className="code mt-2 select-all">{groupCode(result.code)}</p>
        <p className="mt-3 text-sm">
          Paid in {result.receipt.settledMs} ms. {money(spent.toString())} left your float, {money(result.receipt.fee)} of it the route fee.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(result.code!)}
            className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-mist"
          >
            Copy code
          </button>
          {canType && (
            <button type="button" onClick={() => onTypeOnKit(result.code!)} className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-mist">
              Type it on the kit for me
            </button>
          )}
        </div>
        {canType && <p className="mt-2 text-xs text-mist">The shortcut only saves you typing. A real kit has no connection: someone reads the code out and keys it in.</p>}
      </div>
    );
  }

  if (result.status === "pending") {
    return (
      <div className="arrive rounded-xl border border-mist/60 p-4">
        <p className="font-bold">Payment still in transit</p>
        <p className="mt-1 text-sm">{result.error}</p>
      </div>
    );
  }

  return (
    <div className="arrive rounded-xl border border-stop/60 p-4">
      <p className="font-bold text-stop">{result.status === "refused" ? "Invoice refused, nothing paid" : "No code, no charge"}</p>
      <p className="mt-1 text-sm">{result.error}</p>
      {result.status === "refused" && (
        <ul className="mt-2 list-disc pl-5 text-sm">
          {result.checks.filter((c) => !c.ok).map((c) => (
            <li key={c.label}>Failed: {c.label}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-sm text-mist">
        {result.float.before === result.float.after ? `Float unchanged at ${money(result.float.after)}.` : `Float is now ${money(result.float.after)}.`}
      </p>
    </div>
  );
}
