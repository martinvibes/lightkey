"use client";

import { useEffect, useState } from "react";
import { explorerTx } from "@/lib/docs";
import { daysLabel, formatUnits, timeAgo } from "@/lib/format";
import type { IssuerDashboard, NetworkStatus } from "@/lib/types";

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

type Link = NetworkStatus["agentToHub"];

/** One channel: whether it is open, what it can carry, and the on-chain transaction that funded it. */
function Channel({ link, chain, asset, sender }: { link: Link; chain: string; asset: string; sender: string }) {
  if (!link) return <p className="verdict refuse">No open channel right now.</p>;
  const url = link.fundingTx ? explorerTx(chain, link.fundingTx) : null;
  return (
    <>
      <p>
        Open. {sender} can send <span className="num">{formatUnits(link.local)}</span> {asset} through it.
      </p>
      {link.fundingTx ? (
        <p className="verdict">
          Funded on chain by{" "}
          {url ? (
            <a className="hex" href={url} target="_blank" rel="noreferrer">
              {link.fundingTx}
            </a>
          ) : (
            <span className="hex">{link.fundingTx}</span>
          )}
        </p>
      ) : null}
    </>
  );
}

/**
 * What the three Fiber nodes report right now, so a reader can check that the demo's
 * payments are real: who the nodes are, which on-chain transactions funded the channels,
 * and the last sale the solar company was paid for.
 */
export default function LiveProof() {
  const [network, setNetwork] = useState<NetworkStatus | null>(null);
  const [issuer, setIssuer] = useState<IssuerDashboard | null>(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    let stopped = false;
    const read = async () => {
      try {
        const [n, i] = await Promise.all([getJson<NetworkStatus>("/api/network"), getJson<IssuerDashboard>("/api/issuer/dashboard")]);
        if (stopped) return;
        setNetwork(n);
        setIssuer(i);
        setOffline(false);
      } catch {
        if (!stopped) setOffline(true);
      }
    };
    void read();
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") void read();
    }, 6000);
    return () => {
      stopped = true;
      clearInterval(poll);
    };
  }, []);

  // The pill in the top bar shows the same state here as it does beside the demo.
  useEffect(() => {
    document.documentElement.dataset.net = offline ? "down" : !network ? "wait" : network.outage || !network.issuerLinked ? "cut" : "live";
  }, [offline, network]);

  const asset = network?.asset ?? "CKB";
  const chain = network?.chain ?? "testnet";
  const sale = issuer?.sales.find((s) => s.status === "paid") ?? null;
  const stamp = offline ? "Nodes not answering" : network ? "Read just now" : "Reading the nodes";

  return (
    <div className="console proof">
      <div className="console-bar">
        <span className="kicker">The three nodes</span>
        <span className={`stamp ${offline ? "refuse" : network ? "allow" : ""}`} role="status">
          {stamp}
        </span>
      </div>

      <div className="console-body">
        <div className="line">
          <span className="label">Network</span>
          <div>
            <p>{network ? `CKB ${chain}, Fiber node v${network.version}` : "Not yet known"}</p>
          </div>
        </div>

        <div className="line">
          <span className="label">Agent</span>
          <div>
            <p className="hex">{network?.nodes.agent ?? "Not yet known"}</p>
          </div>
        </div>

        <div className="line">
          <span className="label">Hub</span>
          <div>
            <p className="hex">{network?.nodes.hub ?? "Not yet known"}</p>
          </div>
        </div>

        <div className="line">
          <span className="label">Solar company</span>
          <div>
            <p className="hex">{network?.nodes.issuer ?? "Not yet known"}</p>
            <p className="verdict">Every invoice is signed with this key. The receipt check on the demo recovers it from the signature.</p>
          </div>
        </div>

        <div className="line">
          <span className="label">Agent to hub</span>
          <div>{network ? <Channel link={network.agentToHub} chain={chain} asset={asset} sender="The agent" /> : <p>Not yet known</p>}</div>
        </div>

        <div className="line">
          <span className="label">Hub to company</span>
          <div>{network ? <Channel link={network.hubToIssuer} chain={chain} asset={asset} sender="The hub" /> : <p>Not yet known</p>}</div>
        </div>

        <div className="line">
          <span className="label">Latest sale</span>
          <div>
            {sale ? (
              <>
                <p>
                  {daysLabel(sale.days)} for kit {sale.serial}, <span className="num">{formatUnits(sale.amount)}</span> {sale.asset},{" "}
                  {timeAgo(sale.paidAt ?? sale.createdAt)}.
                </p>
                <p className="verdict">
                  Payment hash <span className="hex">{sale.paymentHash}</span>
                </p>
              </>
            ) : (
              <p>{issuer ? "No sale yet. Make one on the demo and it shows here." : "Not yet known"}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
