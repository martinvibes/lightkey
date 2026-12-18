"use client";

import { useEffect, useRef } from "react";
import { useReveal } from "@/lib/motion";
import { Mark } from "./ui";

/** The bar floats over every section, so it takes its ink from whichever one is under it. */
export default function TopBar() {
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
      <a href="#top" className="wordmark" aria-label="LightKey, back to the top">
        <Mark />
        LightKey
      </a>
      <div className="top-end">
        <nav className="top-links" aria-label="On this page">
          <a href="#check">Receipt</a>
          <a href="#how">How it works</a>
          <a href="#real">What is real</a>
          <a href="https://github.com/martinvibes/lightkey">GitHub</a>
        </nav>
        <span className="pill net" role="status">
          <span className="dot" />
          <span data-when="wait">Connecting</span>
          <span data-when="live">Fiber testnet live</span>
          <span data-when="cut">Solar company offline</span>
          <span data-when="down">Nodes offline</span>
        </span>
        <a className="btn slim" href="#demo">
          Try the demo
        </a>
      </div>
    </header>
  );
}
