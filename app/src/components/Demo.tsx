"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AgentPhone from "./AgentPhone";
import IssuerLog from "./IssuerLog";
import Receipt from "./Receipt";
import RouteStrip, { OutageSwitch } from "./RouteStrip";
import SolarKit from "./SolarKit";
import { Lines } from "./ui";
import { isLit, loadKit, saveKit, skipDays, unboxKit, type Kit } from "@/lib/device";
import type { AgentState, IssuerDashboard, NetworkStatus, Phase, PurchaseResult } from "@/lib/types";

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body as T;
}

export default function Demo() {
  const [kit, setKit] = useState<Kit | null>(null);
  const [kitBusy, setKitBusy] = useState(false);
  const [entry, setEntry] = useState("");
  const [submitSignal, setSubmitSignal] = useState(0);

  const [agent, setAgent] = useState<AgentState | null>(null);
  const [network, setNetwork] = useState<NetworkStatus | null>(null);
  const [issuer, setIssuer] = useState<IssuerDashboard | null>(null);
  const [offline, setOffline] = useState<string | null>(null);

  const [serial, setSerial] = useState("");
  const [days, setDays] = useState(3);
  const [phase, setPhase] = useState<Phase>("idle");
  const [result, setResult] = useState<PurchaseResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outageBusy, setOutageBusy] = useState(false);
  const [, setTick] = useState(0);

  const stageRef = useRef<HTMLDivElement>(null);
  const kitRef = useRef<HTMLDivElement>(null);
  const typing = useRef<ReturnType<typeof setTimeout>[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [a, n, i] = await Promise.all([
        getJson<AgentState>("/api/agent/state"),
        getJson<NetworkStatus>("/api/network"),
        getJson<IssuerDashboard>("/api/issuer/dashboard"),
      ]);
      setAgent(a);
      setNetwork(n);
      setIssuer(i);
      setOffline(null);
    } catch (err) {
      setOffline(err instanceof Error ? err.message : "The demo's Fiber nodes are not answering.");
    }
  }, []);

  // First load: restore this browser's kit, or unbox one.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loading = refresh();
      const stored = loadKit();
      const ready = stored ?? (await unboxKit().catch(() => null));
      if (!cancelled && ready) {
        setKit(ready);
        setSerial(ready.serial);
      }
      await loading;
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  // Keep balances and the solar company's log current, and re-check the lamp once a second.
  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5000);
    const tick = setInterval(() => setTick((t) => t + 1), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [refresh]);

  // Tell the pill in the top bar how the network is doing.
  useEffect(() => {
    document.documentElement.dataset.net = offline ? "down" : !network ? "wait" : network.outage || !network.issuerLinked ? "cut" : "live";
  }, [offline, network]);

  // Tell the stylesheet where the lamp hangs, so its light falls from the right spot.
  useEffect(() => {
    const stage = stageRef.current;
    const kitSeat = kitRef.current;
    if (!stage || !kitSeat) return;
    const place = () => {
      const bulb = kitSeat.querySelector(".pendant svg");
      if (!bulb) return;
      const s = stage.getBoundingClientRect();
      const b = bulb.getBoundingClientRect();
      stage.style.setProperty("--lamp-x", `${b.left + b.width / 2 - s.left}px`);
      stage.style.setProperty("--lamp-y", `${b.top + b.height * 0.56 - s.top}px`);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  const updateKit = useCallback((next: Kit) => {
    setKit(next);
    saveKit(next);
  }, []);

  const sell = useCallback(async () => {
    setPhase("paying");
    setError(null);
    try {
      const outcome = await getJson<PurchaseResult>("/api/agent/buy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ serial, days }),
      });
      setResult(outcome);
      setPhase(outcome.status === "paid" ? "paid" : outcome.status === "pending" ? "idle" : "failed");
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "The sale could not start.");
      setPhase("idle");
    }
    void refresh();
  }, [serial, days, refresh]);

  // Demo shortcut: key the code into the kit one digit at a time, then press enter.
  const typeOnKit = useCallback((code: string) => {
    typing.current.forEach(clearTimeout);
    typing.current = [];
    kitRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setEntry("");
    code.split("").forEach((_, index) => {
      typing.current.push(setTimeout(() => setEntry(code.slice(0, index + 1)), 350 + index * 90));
    });
    typing.current.push(setTimeout(() => setSubmitSignal((s) => s + 1), 350 + code.length * 90 + 350));
  }, []);

  useEffect(() => () => typing.current.forEach(clearTimeout), []);

  const newKit = useCallback(async () => {
    setKitBusy(true);
    try {
      const fresh = await unboxKit();
      setKit(fresh);
      setSerial(fresh.serial);
      setEntry("");
      setResult(null);
      setError(null);
      setPhase("idle");
      void refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register a new kit.");
    } finally {
      setKitBusy(false);
    }
  }, [refresh]);

  const setOutage = useCallback(
    async (on: boolean) => {
      setOutageBusy(true);
      try {
        setNetwork(
          await getJson<NetworkStatus>("/api/network/outage", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ on }),
          }),
        );
        if (on) setPhase("idle");
      } catch {
        void refresh();
      } finally {
        setOutageBusy(false);
      }
    },
    [refresh],
  );

  const lit = kit ? isLit(kit) : false;

  return (
    <>
      <section id="demo" className="act dark" data-tone="dark" aria-labelledby="demo-heading">
        <div className="wrap">
          <div className="act-head">
            <Lines id="demo-heading">
              {[
                "Sell three days of light.",
                <>
                  Then key the code <em className="serif">into the kit.</em>
                </>,
              ]}
            </Lines>
            <p className="lede" data-reveal>
              Live on CKB {network?.chain ?? "testnet"}. Every sale below is a real two-hop Fiber payment.
            </p>
          </div>

          {offline && (
            <p role="alert" className="note refuse mb-6">
              <b>The demo&rsquo;s Fiber nodes are not answering.</b> {offline} The kit still works: it never needs the server.
            </p>
          )}

          <div ref={stageRef} className="stage" data-lit={lit} data-reveal>
            <div className="stage-phone">
              <AgentPhone
                state={agent}
                serial={serial}
                onSerialChange={setSerial}
                days={days}
                onDaysChange={setDays}
                phase={phase}
                result={result}
                error={error}
                onSell={sell}
                onTypeOnKit={typeOnKit}
                kitSerial={kit?.serial ?? null}
              />
            </div>
            <p className="cap cap-phone">The agent&rsquo;s phone</p>

            <div className="stage-route">
              <RouteStrip network={network} phase={phase} result={result} lit={lit} />
            </div>
            <div className="cap cap-route">
              <OutageSwitch network={network} busy={outageBusy} onOutage={setOutage} />
            </div>

            <div ref={kitRef} className="stage-kit">
              <SolarKit kit={kit} onKitChange={updateKit} entry={entry} onEntryChange={setEntry} submitSignal={submitSignal} />
            </div>
            <div className="cap cap-kit">
              <span>The customer&rsquo;s kit, simulated</span>
              <button type="button" className="textlink" disabled={!kit} onClick={() => kit && updateKit(skipDays(kit, 1))}>
                Skip a day
              </button>
              <button type="button" className="textlink" disabled={kitBusy} onClick={newKit}>
                New kit
              </button>
            </div>

            <span className="counter" aria-hidden="true" />
          </div>
        </div>
      </section>

      <section id="check" className="act light" data-tone="light" aria-labelledby="check-heading">
        <div className="wrap">
          <Receipt result={result} />
        </div>
      </section>

      <section id="books" className="act dark" data-tone="dark" aria-labelledby="books-heading">
        <div className="wrap">
          <IssuerLog data={issuer} network={network} />
        </div>
      </section>
    </>
  );
}
