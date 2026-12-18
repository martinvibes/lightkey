"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { REPO } from "@/lib/docs";
import { useReveal } from "@/lib/motion";
import { Mark } from "./ui";

/** The bar floats over every section, so it takes its ink from whichever one is under it. */
export default function TopBar({ page = "home" }: { page?: "home" | "docs" }) {
  const home = page === "home";
  const bar = useRef<HTMLElement>(null);
  useReveal();

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let tone = "dark";
      for (const el of document.querySelectorAll<HTMLElement>("[data-tone]")) {
        const box = el.getBoundingClientRect();
        if (box.top <= 34 && box.bottom > 34) tone = el.dataset.tone ?? "dark";
      }
      bar.current?.classList.toggle("light", tone === "light");
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header ref={bar} className="top">
      {home ? (
        <a href="#top" className="wordmark" aria-label="LightKey, back to the top">
          <Mark />
          LightKey
        </a>
      ) : (
        <Link href="/" className="wordmark" aria-label="LightKey, home">
          <Mark />
          LightKey
        </Link>
      )}
      <div className="top-end">
        <nav className="top-links" aria-label="Site">
          {home ? (
            <>
              <a href="#check">Receipt</a>
              <a href="#how">How it works</a>
              <a href="#real">What is real</a>
            </>
          ) : (
            <Link href="/#demo">Demo</Link>
          )}
          {/* The one link that leads to another page stays when the bar gets tight. */}
          <Link href="/docs" className="keep" aria-current={home ? undefined : "page"}>
            Docs
          </Link>
          <a href={REPO}>GitHub</a>
        </nav>
        <span className="pill net" role="status">
          <span className="dot" />
          <span data-when="wait">Connecting</span>
          <span data-when="live">Fiber testnet live</span>
          <span data-when="cut">Solar company offline</span>
          <span data-when="down">Nodes offline</span>
        </span>
        {home ? (
          <a className="btn slim" href="#demo">
            Try the demo
          </a>
        ) : (
          <Link className="btn slim" href="/#demo">
            Try the demo
          </Link>
        )}
      </div>
    </header>
  );
}
