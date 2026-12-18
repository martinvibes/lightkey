"use client";

import { useEffect, useState } from "react";
import { DOC_SECTIONS } from "@/lib/docs";

/** The docs page's list of sections. It marks the one being read. */
export default function DocsNav() {
  const [active, setActive] = useState<string>(DOC_SECTIONS[0].id);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      let current: string = DOC_SECTIONS[0].id;
      for (const { id } of DOC_SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 150) current = id;
      }
      // The last section is short, so it may never reach the top of the screen.
      const page = document.documentElement;
      if (window.innerHeight + window.scrollY >= page.scrollHeight - 4) current = DOC_SECTIONS[DOC_SECTIONS.length - 1].id;
      setActive(current);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };
    queue();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav className="docs-nav" aria-label="On this page">
      {DOC_SECTIONS.map(({ id, label }) => (
        <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined}>
          {label}
        </a>
      ))}
    </nav>
  );
}
