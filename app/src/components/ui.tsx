// Small shared pieces: the mark, the arrow on a button, and a headline whose lines rise one by one.
import type { CSSProperties, ReactNode } from "react";

/** A key whose bow is a striped sun. The lit bar runs on to become the blade. */
export function Mark() {
  return (
    <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <clipPath id="lk-bow">
          <circle cx="22" cy="32" r="18" />
        </clipPath>
      </defs>
      <g clipPath="url(#lk-bow)" fill="currentColor">
        <rect y="13" width="44" height="5" />
        <rect y="21.2" width="44" height="5" />
        <rect y="37.8" width="44" height="5" />
        <rect y="46" width="44" height="5" />
      </g>
      <rect x="4" y="29.5" width="57" height="5" fill="#ffc24d" />
      <rect x="47" y="34.5" width="5" height="7.5" fill="#ffc24d" />
      <rect x="56" y="34.5" width="5" height="5" fill="#ffc24d" />
    </svg>
  );
}

export function Arrow() {
  return (
    <svg className="arrow" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 8h10.5M9 3.8 13.2 8 9 12.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A section headline. Each child is one line; the stylesheet slides them up when they come on screen. */
export function Lines({ children, as: Tag = "h2", id }: { children: ReactNode[]; as?: "h2" | "h3"; id?: string }) {
  return (
    <Tag className="lines" id={id}>
      {children.map((line, i) => (
        <span key={i} style={{ "--i": i } as CSSProperties}>
          <span>{line}</span>
        </span>
      ))}
    </Tag>
  );
}
