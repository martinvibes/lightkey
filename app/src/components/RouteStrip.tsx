"use client";

import { useEffect, useState } from "react";
import type { NetworkStatus, Phase, PurchaseResult } from "@/lib/types";

type Props = {
  network: NetworkStatus | null;
  phase: Phase;
  result: PurchaseResult | null;
  /** The kit on this page has credit. */
  lit: boolean;
};

/**
 * The payment's route, drawn as one wire leaving the phone: through the hub, to the solar
 * company. One sentence under it says what is happening. Nothing else.
 */
export default function RouteStrip({ network, phase, result, lit }: Props) {
  const cut = Boolean(network && (network.outage || !network.issuerLinked));
  const fee = network?.hubToIssuer ? network.hubToIssuer.feePpm / 10000 : null;

  let caption: string;
  if (phase === "paying") caption = "Paying the solar company through the hub.";
  else if (phase === "paid" && result?.receipt)
    caption = lit
      ? "The kit checked the code on its own, with no connection. The light is on."
      : `Settled in ${result.receipt.settledMs} ms. The secret came back along the wire, with the code inside it.`;
  else if (phase === "failed") caption = "Nothing was collected, so no secret was revealed. The float is untouched.";
  else if (cut) caption = "The solar company cannot be reached. Try a sale and see what the agent loses: nothing.";
  else caption = "Press sell. A real payment crosses two Fiber hops, and the code comes back with it.";

  return (
    <div data-phase={phase}>
      <div className="track" role="img" aria-label="The agent pays the solar company through a hub. The payment goes out, and the secret comes back.">
        <div className="wire near">
          <i />
        </div>
        <div className="stop mid">
          <span>
            Hub
            <small>{fee !== null ? `${fee}% fee` : "forwards"}</small>
          </span>
        </div>
        <div className="wire far" data-cut={cut ? "true" : "false"}>
          <i />
        </div>
        <div className="stop far">
          <span>
            Solar company
            <small>holds the code</small>
          </span>
        </div>
      </div>

      <p className="caption" aria-live="polite">
        {caption}
      </p>
    </div>
  );
}

/** The one failure a visitor can cause: take the solar company off the network for a while. */
export function OutageSwitch({ network, busy, onOutage }: { network: NetworkStatus | null; busy: boolean; onOutage: (on: boolean) => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const secondsLeft = network?.outage ? Math.max(0, Math.ceil((network.outage.until - now) / 1000)) : 0;
  const label = network?.outage
    ? `Solar company offline for ${secondsLeft} s. Now try to sell.`
    : network && !network.issuerLinked
      ? "Solar company reconnecting"
      : "Solar company online";

  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={!network?.outage}
        aria-labelledby="issuer-online"
        disabled={busy || !network}
        onClick={() => onOutage(!network?.outage)}
        className="switch"
      />
      <span id="issuer-online" title="Switching this off makes the hub drop its connection to the solar company's node for 90 seconds.">
        {label}
      </span>
    </>
  );
}
