"use client";

import { useEffect, useState } from "react";
import { formatUnits } from "@/lib/format";
import type { NetworkStatus, Phase, PurchaseResult } from "@/lib/types";

type Props = {
  network: NetworkStatus | null;
  phase: Phase;
  result: PurchaseResult | null;
  onOutage: (on: boolean) => void;
  outageBusy: boolean;
};

function Node({ name, role, active }: { name: string; role: string; active?: boolean }) {
  return (
    <div className="flex w-[4.6rem] shrink-0 flex-col items-center text-center">
      <span className={`block h-4 w-4 rounded-full border-2 ${active ? "border-lamp bg-lamp" : "border-mist bg-night"}`} />
      <span className="mt-2 text-sm leading-tight font-semibold">{name}</span>
      <span className="text-xs leading-tight text-mist">{role}</span>
    </div>
  );
}

export default function RouteStrip({ network, phase, result, onOutage, outageBusy }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const symbol = network?.asset ?? "";
  const cut = Boolean(network && (network.outage || !network.issuerLinked));
  const secondsLeft = network?.outage ? Math.max(0, Math.ceil((network.outage.until - now) / 1000)) : 0;
  const fee = network?.hubToIssuer ? network.hubToIssuer.feePpm / 10000 : null;

  let status: string;
  if (phase === "paying") status = "Sending the payment toward the issuer. It can only be collected by revealing the secret.";
  else if (phase === "paid" && result?.receipt)
    status = `Settled in ${result.receipt.settledMs} ms. The issuer collected by revealing the secret, and the secret carried the code back to the agent.`;
  else if (phase === "failed") status = "Nothing was collected, so no secret was revealed and the agent's float is where it was.";
  else if (cut) status = "The issuer cannot be reached. Try a sale now to see what the agent loses: nothing.";
  else status = "Idle. Sell a bundle to watch a payment cross both hops.";

  return (
    <div data-phase={phase}>
      <div className="flex items-start">
        <Node name="Agent" role="pays" active={phase === "paid"} />
        <div className="mt-[0.45rem] flex flex-1 items-center">
          <div className="wire">
            <span className="pulse pulse-out" />
            <span className="pulse pulse-back" style={{ animationDelay: "310ms" }} />
          </div>
        </div>
        <Node name="Hub" role={fee !== null ? `forwards, ${fee}% fee` : "forwards"} />
        <div className="mt-[0.45rem] flex flex-1 items-center">
          <div className="wire" data-cut={cut}>
            <span className="pulse pulse-out" style={{ animationDelay: "260ms" }} />
            <span className="pulse pulse-back" />
          </div>
        </div>
        <Node name="Issuer" role="holds the code" active={phase === "paid"} />
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
        <dt className="text-mist">Agent can send</dt>
        <dd className="text-right tabular-nums">{network?.agentToHub ? `${formatUnits(network.agentToHub.local)} ${symbol}` : "no channel"}</dd>
        <dt className="text-mist">Hub can forward</dt>
        <dd className="text-right tabular-nums">{network?.hubToIssuer ? `${formatUnits(network.hubToIssuer.local)} ${symbol}` : "no channel"}</dd>
        <dt className="text-mist">On the issuer&rsquo;s side</dt>
        <dd className="text-right tabular-nums">{network?.hubToIssuer ? `${formatUnits(network.hubToIssuer.remote)} ${symbol}` : "0.00"}</dd>
      </dl>

      <p className="mt-4 min-h-[4.5rem] text-sm" aria-live="polite">
        {status}
      </p>

      <div className="mt-2 border-t border-line pt-4">
        {network?.outage ? (
          <>
            <p className="text-sm font-semibold text-stop">Issuer unreachable for another {secondsLeft} s</p>
            <button
              type="button"
              disabled={outageBusy}
              onClick={() => onOutage(false)}
              className="mt-2 rounded-full border border-line px-3 py-1.5 text-sm hover:border-mist disabled:opacity-50"
            >
              Bring the issuer back now
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={outageBusy || !network}
              onClick={() => onOutage(true)}
              className="rounded-full border border-stop/70 px-3 py-1.5 text-sm text-stop hover:bg-stop/10 disabled:opacity-50"
            >
              Cut the issuer off for 90 seconds
            </button>
            <p className="mt-2 text-xs text-mist">
              {network && !network.issuerLinked
                ? "The link is coming back. Routes recover about 15 seconds after it does."
                : "Then try to sell. The failure is real: the hub drops its connection to the issuer's node."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
