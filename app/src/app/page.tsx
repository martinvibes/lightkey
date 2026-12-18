import Demo from "@/components/Demo";
import Hero from "@/components/Hero";
import TopBar from "@/components/TopBar";
import { Arrow, Lines } from "@/components/ui";
import { Veil } from "@/components/Veil";

const REPO = "https://github.com/martinvibes/lightkey";

const STEPS = [
  {
    title: "Cash and a serial number",
    body: "The customer hands the agent cash and reads out the serial number printed on the kit.",
  },
  {
    title: "A signed price, with the code locked inside",
    body: "The agent's app asks the solar company for a price. The answer is a signed Fiber invoice that names the kit and the bundle. The unlock code is hidden in the invoice's payment secret.",
  },
  {
    title: "Payment and code change hands together",
    body: "The agent's node pays through the hub. The company can collect only by revealing the secret, and the secret travels back along the same route to the agent.",
  },
  {
    title: "Nine digits on a keypad",
    body: "The agent reads the code out of the secret. The customer keys it into the kit, which checks it with its own key, offline, and turns the light on.",
  },
];

const LIMITS = [
  {
    title: "The payment proves a secret was delivered, not that the code works",
    body: "An agent cannot test a code before paying. What it holds afterwards is the company's signed invoice naming the kit and bundle, plus the secret. That pins a bad code on the company, but showing it to a third party still needs the kit or the company's key.",
  },
  {
    title: "The hub sees the code",
    body: "Every node on the route learns the secret. The code is useless without the one physical kit it was made for, and by then it is paid for. Fiber's planned point-locked payments would hide it.",
  },
  {
    title: "A stalled hop can hold the float for a while",
    body: "If a node stops responding mid-payment, the agent's money is locked, not lost. It either completes or returns when the payment times out, which the app sets to 30 seconds.",
  },
  {
    title: "Cash and keypad sit outside the exchange",
    body: "The agent still has to collect cash, and someone still has to type nine digits. LightKey only removes the risk between the agent and the solar company.",
  },
];

const REAL = [
  "Three Fiber Network nodes (v0.10.1) on CKB testnet, with funded channels between agent, hub and issuer.",
  "The invoice: created by the issuer's node with a chosen secret and sha256, and signed by it.",
  "The two-hop payment, the hub's fee, and the secret handed back by the agent's own node.",
  "The codes: generated and checked with EnAccess's OpenPAYGO library, the algorithm real kits run.",
  "The failure: the hub really drops its connection to the issuer's node.",
];

const SIMULATED = [
  "The kit is a keypad in your browser, not hardware. It runs the same code check a real kit runs.",
  "The agent's app and the solar company's service run on one server here. They talk only over the company's public API and through Fiber.",
  "The customer's cash, and the reading-out of the code, are left to your imagination.",
  "Prices are in testnet CKB. The stablecoin channel is the next step, not part of this demo.",
  "Every visitor spends the same agent float. When it runs low, the issuer sends its takings back so the next visitor can still buy.",
];

export default function Home() {
  return (
    <div id="top">
      <TopBar />

      <main>
        <Hero />
        <Demo />

        <section id="how" className="act light" data-tone="light" aria-labelledby="how-heading">
          <div className="wrap">
            <div className="act-head">
              <Lines id="how-heading">
                {[
                  "A sale takes four steps.",
                  <>
                    The kit <em className="serif">never goes online.</em>
                  </>,
                ]}
              </Lines>
              <p className="lede" data-reveal>
                Kits already accept OpenPAYGO codes typed on a keypad. LightKey changes how the code is paid for, not the code, so nothing on the kit
                changes: no internet, no new firmware.
              </p>
            </div>
            <ol className="seq" data-reveal>
              {STEPS.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="real" className="act dark" data-tone="dark" aria-labelledby="real-heading">
          <div className="wrap">
            <div className="act-head">
              <Lines id="real-heading">
                {[
                  "What is real here,",
                  <>
                    and <em className="serif">what is not.</em>
                  </>,
                ]}
              </Lines>
            </div>
            <div className="grid gap-5 md:grid-cols-2 lg:gap-6">
              <div className="sheet" data-reveal>
                <div className="sheet-head">
                  <span className="kicker">Real</span>
                  <span className="stamp allow">Live on testnet</span>
                </div>
                <ul className="plain-list sheet-pad" style={{ paddingTop: 8 }}>
                  {REAL.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className="sheet" data-reveal style={{ "--d": 1 } as React.CSSProperties}>
                <div className="sheet-head">
                  <span className="kicker">Simulated</span>
                  <span className="stamp">Stand-ins</span>
                </div>
                <ul className="plain-list sheet-pad" style={{ paddingTop: 8 }}>
                  {SIMULATED.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div id="limits" className="act-head" style={{ marginTop: "clamp(72px, 10vw, 140px)" }}>
              <Lines>
                {[
                  "What it does not do.",
                  <>
                    Four limits, <em className="serif">stated plainly.</em>
                  </>,
                ]}
              </Lines>
            </div>
            <dl className="limits" data-reveal>
              {LIMITS.map((limit) => (
                <div key={limit.title}>
                  <dt>
                    <h3>{limit.title}</h3>
                  </dt>
                  <dd>{limit.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="finale dark" data-tone="dark" aria-labelledby="finale-heading">
          <Veil />
          <h2 className="display" id="finale-heading">
            <span>
              <span>No code,</span>
            </span>
            <span>
              <em className="serif">no charge.</em>
            </span>
          </h2>
          <div className="row" style={{ justifyContent: "center" }}>
            <a className="btn big" href="#demo">
              Try the demo <Arrow />
            </a>
            <a className="btn big plain" href={REPO}>
              Read the code
            </a>
          </div>
        </section>
      </main>

      <footer className="foot dark">
        <div className="wrap">
          <p>
            Built for the Nervos &ldquo;Show Me the Use Case&rdquo; Fiber Network hackathon, December 2026. Codes follow the open OpenPAYGO Token standard
            maintained by EnAccess.
          </p>
          <a href={REPO}>github.com/martinvibes/lightkey</a>
        </div>
      </footer>
    </div>
  );
}
