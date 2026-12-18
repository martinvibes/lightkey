"use client";

// The opening scene, pinned while you scroll: an unlock code woven into a field of lines, the
// lines lifting over it until it cannot be read (that is the code inside an unpaid payment), and
// then settling flat again once the payment lands.
import { useRef, type CSSProperties, type ReactNode } from "react";
import { span, useScrub } from "@/lib/motion";
import { Arrow } from "./ui";
import { Veil, type VeilDrive } from "./Veil";

/** A made-up code, for the picture only. */
const SAMPLE_CODE = "417 302 986";

type Beat = { lines: ReactNode[]; body: string };

const BEATS: Beat[] = [
  {
    lines: [
      "Pay for light.",
      <>
        The code <em className="serif">comes with it.</em>
      </>,
    ],
    body: "Prepaid solar codes, sold over Fiber on Nervos CKB.",
  },
  {
    lines: ["The code is sealed", "inside the payment."],
    body: "The solar company hides it in the payment's secret. Only a hash of it travels.",
  },
  {
    lines: ["Paid, and it opens.", "Unpaid, nothing moves."],
    body: "The agent's own node hands the secret back the moment the money lands.",
  },
];

/** When each headline is on screen, as fractions of the scroll: fade in from a to b, out from c to d. */
const WINDOWS = [
  [0, 0, 0.16, 0.26],
  [0.3, 0.42, 0.58, 0.66],
  [0.72, 0.84, 2, 3],
];

export default function Hero() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const drive = useRef<VeilDrive>({ relief: 0, soften: 0, glow: 1 });

  useScrub(track, (p) => {
    const el = stage.current;
    if (!el) return;
    // The cloth rises over the code and softens until it cannot be read, then sharpens and
    // settles flat again for the agent who paid.
    drive.current.relief = span(p, 0.2, 0.42) * (1 - span(p, 0.76, 0.94));
    drive.current.soften = span(p, 0.32, 0.52) * (1 - span(p, 0.66, 0.8));

    el.querySelectorAll<HTMLElement>(".beat").forEach((beat, i) => {
      const [a, b, c, d] = WINDOWS[i];
      const shown = i === 0 ? 1 : span(p, a, b);
      const gone = span(p, c, d);
      beat.style.setProperty("--in", String(shown));
      beat.style.setProperty("--out", String(gone));
      beat.toggleAttribute("data-live", shown > 0.6 && gone < 0.4);
    });
    el.style.setProperty("--gone", String(span(p, 0, 0.05)));
  });

  return (
    <section ref={track} className="hero-track dark" data-tone="dark" aria-label="How LightKey carries an unlock code inside a payment">
      <div ref={stage} className="hero-stage">
        <Veil text={SAMPLE_CODE} drive={drive} centerY={0.73} fade />

        {BEATS.map((beat, i) => {
          const Title = i === 0 ? "h1" : "h2";
          return (
            <div key={i} className="beat" style={i === 0 ? ({ "--in": 1 } as CSSProperties) : undefined}>
              <Title className="display">
                {beat.lines.map((line, k) => (
                  <span key={k}>
                    <span className="ch-line">{line}</span>
                  </span>
                ))}
              </Title>
              <p className="ch-fade">{beat.body}</p>
              {i === 0 ? (
                <div className="ch-fade row">
                  <a className="btn" href="#demo">
                    Try the demo <Arrow />
                  </a>
                  <a className="btn plain" href="#how">
                    How a sale works
                  </a>
                </div>
              ) : null}
            </div>
          );
        })}

        <span className="scroll-cue" aria-hidden="true" />
      </div>
    </section>
  );
}
