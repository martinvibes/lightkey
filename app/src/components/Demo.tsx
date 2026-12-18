"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AgentPhone from "./AgentPhone";
import IssuerLog from "./IssuerLog";
import Receipt from "./Receipt";
import RouteStrip from "./RouteStrip";
import SolarKit from "./SolarKit";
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

  // Keep balances and the issuer's log current, and re-check the lamp once a second.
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

  // Tell the stylesheet where the lamp is, so its light spreads from the right spot.
  useEffect(() => {
    const stage = stageRef.current;
    const lamp = kitRef.current;
    if (!stage || !lamp) return;
    const place = () => {
      const s = stage.getBoundingClientRect();
      const l = lamp.getBoundingClientRect();
      stage.style.setProperty("--lamp-x", `${l.left + l.width / 2 - s.left}px`);
      stage.style.setProperty("--lamp-y", `${l.top - s.top + 90}px`);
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
      <div ref={stageRef} className="stage" data-lit={lit}>
        {offline && (
          <p role="alert" className="mb-6 rounded-xl border border-stop/60 px-4 py-3 text-sm">
            <span className="font-semibold text-stop">The demo&rsquo;s Fiber nodes are not answering.</span> {offline} The kit still works: it never needs
            the server.
          </p>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)_minmax(0,22rem)] lg:items-start lg:gap-8">
          <section aria-labelledby="agent-heading">
            <h2 id="agent-heading" className="text-xl font-bold">
              The agent&rsquo;s phone
            </h2>
            <p className="mt-1 mb-4 text-sm text-mist">A kiosk owner with one float in one Fiber channel.</p>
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
          </section>

          <section aria-labelledby="route-heading">
            <h2 id="route-heading" className="text-xl font-bold">
              The payment
            </h2>
            <p className="mt-1 mb-4 text-sm text-mist">
              Three real Fiber nodes{network ? ` (v${network.version}) on CKB ${network.chain}` : ""}, two hops.
            </p>
            <div className="panel p-5">
              <RouteStrip network={network} phase={phase} result={result} onOutage={setOutage} outageBusy={outageBusy} />
            </div>
          </section>

          <section aria-labelledby="kit-heading">
            <h2 id="kit-heading" className="text-xl font-bold">
              The customer&rsquo;s kit
            </h2>
            <p className="mt-1 mb-2 text-sm text-mist">
              Simulated in your browser. It checks codes with its own key and never calls the server, so it works with your connection off.
            </p>
            <div ref={kitRef}>
              <SolarKit
                kit={kit}
                onKitChange={updateKit}
                entry={entry}
                onEntryChange={setEntry}
                submitSignal={submitSignal}
                onSkipDay={() => kit && updateKit(skipDays(kit, 1))}
                onNewKit={newKit}
                busy={kitBusy}
              />
            </div>
          </section>
        </div>
      </div>

      <div className="mt-16 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start lg:gap-8">
        <section id="receipt" aria-labelledby="receipt-heading" className="panel scroll-mt-6 p-6">
          <h2 id="receipt-heading" className="text-2xl font-bold">
            Check it yourself
          </h2>
          <div className="mt-4">
            <Receipt result={result} />
          </div>
        </section>

        <section id="issuer" aria-labelledby="issuer-heading" className="panel scroll-mt-6 p-6">
          <h2 id="issuer-heading" className="text-2xl font-bold">
            The solar company&rsquo;s books
          </h2>
          <p className="mt-1 text-sm text-mist">What {issuer?.issuer.name ?? "the issuer"} sees. A code shows here only after it was paid for.</p>
          <div className="mt-4">
            <IssuerLog data={issuer} />
          </div>
        </section>
      </div>
    </>
  );
}
