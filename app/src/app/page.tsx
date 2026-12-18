import Link from "next/link";
import Demo from "@/components/Demo";

const STEPS = [
  {
    title: "Cash and a serial number",
    body: "The customer hands the agent cash and reads out the serial number printed on the kit.",
  },
  {
    title: "A signed price, with the code locked inside",
    body: "The agent's app asks the solar company for a price. The company answers with a signed Fiber invoice that names the kit and the bundle. The unlock code is hidden inside the invoice's payment secret.",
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
    <div className="mx-auto max-w-[78rem] px-5 pb-24 sm:px-8">
      <header className="flex items-center justify-between py-6">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          LightKey
        </Link>
        <nav aria-label="On this page" className="flex gap-5 text-sm text-mist">
          <a href="#how" className="hover:text-paper">
            How it works
          </a>
          <a href="#limits" className="hover:text-paper">
            Limits
          </a>
          <a href="#real" className="hover:text-paper">
            What is real
          </a>
        </nav>
      </header>

      <main>
        <div className="max-w-3xl pt-8 pb-12 sm:pt-14 sm:pb-16">
          <h1 className="text-[clamp(2.5rem,6.2vw,4.5rem)] leading-[1.02] font-extrabold tracking-[-0.025em] text-balance">
            Sell a day of light from one float.
          </h1>
          <p className="mt-6 max-w-[38rem] text-lg text-mist sm:text-xl">
            LightKey lets a shop agent sell unlock codes for pay-as-you-go solar kits with no account or credit line at the solar company. The code is the
            secret that completes the payment on Fiber, so the agent&rsquo;s money leaves only if the code arrives.
          </p>
          <p className="mt-4 max-w-[38rem] text-lg">Try it: sell a bundle on the phone, then key the code into the kit.</p>
        </div>

        <Demo />

        <section id="how" aria-labelledby="how-heading" className="mt-24 scroll-mt-6">
          <h2 id="how-heading" className="text-3xl font-extrabold tracking-tight">
            How a sale works
          </h2>
          <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lamp text-lg font-bold text-night">{index + 1}</span>
                <div>
                  <h3 className="text-lg font-bold">{step.title}</h3>
                  <p className="mt-1 max-w-[34rem] text-mist">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-[44rem] text-lg">
            The kit needs no internet and no new firmware. It already accepts OpenPAYGO codes; LightKey changes how the code is paid for, not the code.
          </p>
        </section>

        <section id="limits" aria-labelledby="limits-heading" className="mt-24 scroll-mt-6">
          <h2 id="limits-heading" className="text-3xl font-extrabold tracking-tight">
            What it does not do
          </h2>
          <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
            {LIMITS.map((limit) => (
              <div key={limit.title}>
                <dt className="text-lg font-bold">{limit.title}</dt>
                <dd className="mt-1 max-w-[34rem] text-mist">{limit.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="real" aria-labelledby="real-heading" className="mt-24 scroll-mt-6">
          <h2 id="real-heading" className="text-3xl font-extrabold tracking-tight">
            What is real in this demo, and what is not
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:gap-8">
            <div className="panel p-6">
              <h3 className="text-lg font-bold text-ok">Real</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                {REAL.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="panel p-6">
              <h3 className="text-lg font-bold text-lamp">Simulated</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">
                {SIMULATED.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-24 border-t border-line pt-6 text-sm text-mist">
        <p>
          Built for the Nervos &ldquo;Show Me the Use Case&rdquo; Fiber Network hackathon, December 2026. Codes follow the open OpenPAYGO Token standard
          maintained by EnAccess.
        </p>
      </footer>
    </div>
  );
}
