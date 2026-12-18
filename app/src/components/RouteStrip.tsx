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

function Node({ name, role, on }: { name: string; role: string; on?: boolean }) {
  return (
    <div className="node" data-on={on ? "true" : "false"}>
      <i />
      <b>{name}</b>
      <span>{role}</span>
    </div>
  );
}

function Hop({ cut, lag }: { cut?: boolean; lag: [number, number] }) {
  return (
    <div className="hop" data-cut={cut ? "true" : "false"}>
      <div className="wire out">
        <i style={{ animationDelay: `${lag[0]}ms` }} />
      </div>
      <div className="wire back">
        <i style={{ animationDelay: `${lag[1]}ms` }} />
      </div>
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
  let stamp: { tone: string; text: string };
  if (phase === "paying") {
    status = "Sending the payment toward the solar company. It can only be collected by revealing the secret.";
    stamp = { tone: "", text: "Paying" };
  } else if (phase === "paid" && result?.receipt) {
    status = `Settled in ${result.receipt.settledMs} ms. The solar company collected by revealing the secret, and the secret carried the code back to the agent.`;
    stamp = { tone: "lamp", text: "Settled" };
  } else if (phase === "failed") {
    status = "Nothing was collected, so no secret was revealed and the agent's float is where it was.";
    stamp = { tone: "refuse", text: "No charge" };
  } else if (cut) {
    status = "The solar company cannot be reached. Try a sale now to see what the agent loses: nothing.";
    stamp = { tone: "refuse", text: "Cut off" };
  } else {
    status = "Sell a bundle to watch a payment cross both hops and the code come back.";
    stamp = { tone: "allow", text: "Ready" };
  }

  return (
    <div className="sheet" data-phase={phase}>
      <div className="sheet-head">
        <span className="kicker">The payment</span>
        <span className={`stamp ${stamp.tone}`}>{stamp.text}</span>
      </div>

      <div className="sheet-pad stack" style={{ gap: 22 }}>
        <div className="route-row" role="img" aria-label="Agent pays the issuer through a hub. The payment goes out, the secret comes back.">
          <Node name="Agent" role="pays" on={phase === "paid"} />
          <Hop lag={[0, 310]} />
          <Node name="Hub" role={fee !== null ? `forwards, ${fee}% fee` : "forwards"} />
          <Hop cut={cut} lag={[260, 0]} />
          <Node name="Issuer" role="holds the code" on={phase === "paid"} />
        </div>

        <div className="legend">
          <span>
            <i />
            Payment, locked to a hash
          </span>
          <span>
            <i className="back" />
            The secret, with the code inside
          </span>
        </div>

        <p className="min-h-[4.7rem]" aria-live="polite">
          {status}
        </p>

        <dl className="facts">
          <dt>Agent can send</dt>
          <dd>{network?.agentToHub ? `${formatUnits(network.agentToHub.local)} ${symbol}` : "no channel"}</dd>
          <dt>Hub can forward</dt>
          <dd>{network?.hubToIssuer ? `${formatUnits(network.hubToIssuer.local)} ${symbol}` : "no channel"}</dd>
          <dt>On the solar company&rsquo;s side</dt>
          <dd>{network?.hubToIssuer ? `${formatUnits(network.hubToIssuer.remote)} ${symbol}` : "0.00"}</dd>
        </dl>

        <div className="note">
          <div className="row between" style={{ flexWrap: "nowrap" }}>
            <b id="issuer-online">{network?.outage ? `Solar company offline, ${secondsLeft} s left` : "Solar company online"}</b>
            <button
              type="button"
              role="switch"
              aria-checked={!network?.outage}
              aria-labelledby="issuer-online"
              disabled={outageBusy || !network}
              onClick={() => onOutage(!network?.outage)}
              className="switch"
            />
          </div>
          <p className="hint mt-2">
            {network?.outage
              ? "Now try to sell. No code comes back, and no money leaves the float."
              : network && !network.issuerLinked
                ? "The link is coming back. Routes recover about 15 seconds after it does."
                : "Switch it off for 90 seconds, then try to sell. The failure is real: the hub drops its connection to the solar company's node."}
          </p>
        </div>
      </div>
    </div>
  );
}
