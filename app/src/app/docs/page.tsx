import type { Metadata } from "next";
import Link from "next/link";
import DocsNav from "@/components/DocsNav";
import LiveProof from "@/components/LiveProof";
import TopBar from "@/components/TopBar";
import { Arrow } from "@/components/ui";
import { REAL, REPO, SIMULATED } from "@/lib/docs";

export const metadata: Metadata = {
  title: "LightKey docs: how a sale works, and how to check it",
  description:
    "How LightKey sells a solar unlock code inside a Fiber payment: the message flow, the 32-byte secret, the checks before paying, the API, and live proof read from the nodes.",
};

const ACTORS = [
  {
    name: "The kit",
    body: "Sold on instalments and never online. It stays on while it has credit, and credit is added by typing a nine-digit OpenPAYGO code on its keypad.",
  },
  {
    name: "The agent",
    body: "A shop that takes the customer\u2019s cash. It keeps one balance in its own Fiber node and buys one code at a time.",
  },
  {
    name: "The solar company",
    body: "Makes the codes. It gives the agent no account and no credit, and it is paid before any code leaves.",
  },
  {
    name: "The hub",
    body: "A Fiber node between the two. One channel to it reaches every company, and it keeps 0.1% of each sale.",
  },
];

const LADDER: { from: string; to?: string; via: string; body: string }[] = [
  { from: "Agent", to: "Solar company", via: "Web request", body: "Asks the price of three days for kit SH-612256." },
  {
    from: "Solar company",
    to: "Agent",
    via: "Web request",
    body: "Answers with a signed Fiber invoice. Its payment hash locks a secret, and the secret holds the code.",
  },
  { from: "Agent", via: "On the phone", body: "Runs seven checks on the invoice. One failure stops the sale before any money moves." },
  { from: "Agent", to: "Hub", via: "Fiber", body: "Sends 30.03 CKB, locked to the hash." },
  { from: "Hub", to: "Solar company", via: "Fiber", body: "Forwards 30.00 CKB, locked to the same hash. The 0.03 is its fee." },
  { from: "Solar company", to: "Hub", via: "Fiber", body: "Reveals the secret to collect its 30.00." },
  { from: "Hub", to: "Agent", via: "Fiber", body: "Passes the secret back to collect its 30.03." },
  {
    from: "Agent",
    to: "Kit",
    via: "Keypad",
    body: "Reads the nine-digit code out of the secret. The customer types it in, and the kit checks it with its own key and adds three days.",
  },
];

// A real secret from a test sale on these nodes. Bytes 1 to 4 read as the code 691 836 017.
const SECRET = "01293c947190859ab998b65fc2dea779eba56a91faf33f7cfa2c28366c87c4a1";
const SECRET_BYTES = SECRET.match(/../g) ?? [];

const CHECKS = [
  "The invoice is payable to the solar company\u2019s known node key.",
  "The signature on the invoice recovers to that same key.",
  "The amount matches the company\u2019s published price list.",
  "The description names this kit and this bundle.",
  "The secret is locked with sha256.",
  "The currency and the asset are the expected ones.",
  "The payment hash matches the quote.",
];

const FAILURES = [
  {
    name: "The solar company is unreachable",
    body: "The payment fails in under a second. No secret is revealed and the float does not change. The switch on the demo does this for real: the hub drops its connection to the company\u2019s node.",
  },
  {
    name: "The agent\u2019s node loses the secret",
    body: "The company serves the secret again for a paid invoice. The agent accepts it only if its sha256 equals the payment hash, so this path does not have to be trusted.",
  },
  {
    name: "A quote is abandoned",
    body: "A kit accepts each code number once. The company keeps one payable invoice per kit, cancels it on the node before quoting again, and moves to the next number only when an invoice is paid.",
  },
  {
    name: "A hop stalls mid-payment",
    body: "The app waits 30 seconds, then reports the payment as still on its way and keeps checking. The money is locked, not lost.",
  },
];

const API: { group: string; note: string; routes: { method: string; path: string; body: string }[] }[] = [
  {
    group: "Solar company",
    note: "What an agent\u2019s app may call. Nothing here needs an account.",
    routes: [
      { method: "GET", path: "/api/issuer/catalog", body: "The company\u2019s node key and its price for each bundle." },
      { method: "POST", path: "/api/issuer/quote", body: "Takes a kit serial and a number of days. Returns a signed invoice, payable for three minutes." },
      {
        method: "GET",
        path: "/api/issuer/receipt/{hash}",
        body: "The secret for a paid invoice, in case the agent\u2019s node lost it. Refused until the invoice is paid.",
      },
      { method: "GET", path: "/api/issuer/dashboard", body: "The company\u2019s sales log. A code shows only after it was paid for." },
    ],
  },
  {
    group: "Agent",
    note: "The agent\u2019s own app, talking to the agent\u2019s own node.",
    routes: [
      { method: "POST", path: "/api/agent/buy", body: "Gets a quote, runs the seven checks, pays, and returns the code with its receipt." },
      { method: "GET", path: "/api/agent/state", body: "The float and the agent\u2019s recent sales." },
    ],
  },
  {
    group: "Demo only",
    note: "These exist for the demo and would not ship.",
    routes: [
      { method: "GET", path: "/api/network", body: "The three nodes, their channels and the transactions that funded them." },
      { method: "POST", path: "/api/network/outage", body: "Drops the hub\u2019s link to the solar company for 90 seconds, or restores it." },
      { method: "POST", path: "/api/issuer/devices", body: "Registers a simulated kit and returns its key. A real kit gets its key at the factory." },
    ],
  },
];

export default function Docs() {
  return (
    <div id="top" className="dark">
      <TopBar page="docs" />

      <main className="docs" data-tone="dark">
        <div className="wrap docs-grid">
          <DocsNav />

          <article className="docs-body">
            <header id="overview" className="docs-head">
              <h1>
                How LightKey works, <em className="serif">and how to check it.</em>
              </h1>
              <p className="lede">
                A shop agent sells unlock codes for pay-as-you-go solar kits from one balance. The code travels inside the secret that completes a Fiber
                payment, so the agent is charged only if the code arrives.
              </p>
              <dl className="terms">
                {ACTORS.map((actor) => (
                  <div key={actor.name}>
                    <dt>{actor.name}</dt>
                    <dd>{actor.body}</dd>
                  </div>
                ))}
              </dl>
            </header>

            <section id="sale" aria-labelledby="sale-heading">
              <h2 id="sale-heading">How a sale works</h2>
              <p>One sale, start to finish: three days of light for one kit, at 30 CKB.</p>
              <ol className="ladder">
                {LADDER.map((step) => (
                  <li key={step.body}>
                    <div className="hop">
                      <b>
                        {step.from}
                        {step.to ? (
                          <>
                            <Arrow />
                            {step.to}
                          </>
                        ) : null}
                      </b>
                      <small>{step.via}</small>
                    </div>
                    <p>{step.body}</p>
                  </li>
                ))}
              </ol>
              <p>
                The company can collect only by revealing the secret, and the secret is the code. If the payment fails anywhere on the route, no secret is
                revealed and the agent&rsquo;s balance does not change.
              </p>
              <p>
                The kit needs no internet and no new firmware. It already accepts{" "}
                <a href="https://github.com/EnAccess/OpenPAYGO-Token">OpenPAYGO Token</a> codes, the open standard maintained by EnAccess.
              </p>
            </section>

            <section id="secret" aria-labelledby="secret-heading">
              <h2 id="secret-heading">The secret</h2>
              <p>A Fiber payment secret is 32 bytes. LightKey lays them out so that four of them are the code.</p>
              <div className="bytes" role="img" aria-label="A 32-byte secret: one version byte, four code bytes, then 27 random bytes">
                {SECRET_BYTES.map((byte, i) => (
                  <i key={i} className={i === 0 ? "v" : i < 5 ? "c" : undefined}>
                    {byte}
                  </i>
                ))}
              </div>
              <dl className="bytes-key">
                <div className="v">
                  <dt>Byte 0</dt>
                  <dd>
                    The version, <code>0x01</code>
                  </dd>
                </div>
                <div className="c">
                  <dt>Bytes 1 to 4</dt>
                  <dd>The code as a 32-bit number. These read as 691 836 017.</dd>
                </div>
                <div>
                  <dt>Bytes 5 to 31</dt>
                  <dd>27 random bytes</dd>
                </div>
              </dl>
              <p>
                The random bytes are not optional. A nine-digit code has only a billion possible values, so without them anyone who saw the invoice could
                hash every code and find the right one without paying.
              </p>
            </section>

            <section id="checks" aria-labelledby="checks-heading">
              <h2 id="checks-heading">Checks before paying</h2>
              <p>The invoice is the company&rsquo;s signed statement of the deal. The agent&rsquo;s app refuses to pay unless all seven of these hold.</p>
              <ol className="ladder plain">
                {CHECKS.map((check) => (
                  <li key={check}>
                    <p>{check}</p>
                  </li>
                ))}
              </ol>
              <p>
                After a sale, your browser repeats the two that matter most: it recovers who signed the invoice and hashes the secret.{" "}
                <Link href="/#check">Check a receipt on the demo.</Link>
              </p>
            </section>

            <section id="failures" aria-labelledby="failures-heading">
              <h2 id="failures-heading">When something fails</h2>
              <dl className="terms">
                {FAILURES.map((failure) => (
                  <div key={failure.name}>
                    <dt>{failure.name}</dt>
                    <dd>{failure.body}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section id="proof" aria-labelledby="proof-heading">
              <h2 id="proof-heading">Live proof</h2>
              <p>
                This panel asks the demo&rsquo;s three Fiber nodes what they hold right now. Each channel names the on-chain transaction that funded it, and
                the link opens it on the CKB explorer.
              </p>
              <LiveProof />
              <p>
                To watch a payment move, note what the agent can send, then <Link href="/#demo">make a sale on the demo</Link>. The number drops by the price
                plus the hub&rsquo;s 0.1%.
              </p>
            </section>

            <section id="wallet" aria-labelledby="wallet-heading">
              <h2 id="wallet-heading">No wallet needed</h2>
              <p>
                There is no Connect wallet button, on purpose. A CKB wallet holds coins on the chain and cannot send a Fiber payment. That takes a Fiber node
                with money already locked in a channel.
              </p>
              <p>
                So the demo hands you an agent&rsquo;s node that is already funded, the way a shop agent&rsquo;s phone would be. You sell from its float
                straight away, with nothing to install and no test coins to collect.
              </p>
              <p>
                The coins are testnet CKB and have no money value. The payments are still real Fiber payments, and the proof above is read from the nodes, not
                written into the page.
              </p>
            </section>

            <section id="real" aria-labelledby="real-heading">
              <h2 id="real-heading">Real and simulated</h2>
              <div className="pair">
                <div>
                  <h3>
                    <span className="dot" aria-hidden="true" />
                    Real
                  </h3>
                  <ul>
                    {REAL.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3>
                    <span className="dot off" aria-hidden="true" />
                    Simulated
                  </h3>
                  <ul>
                    {SIMULATED.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
              <p>
                What it cannot do is listed just as plainly. <Link href="/#limits">Read the four limits.</Link>
              </p>
            </section>

            <section id="api" aria-labelledby="api-heading">
              <h2 id="api-heading">API</h2>
              <p>The agent&rsquo;s app reaches the solar company only through these routes and through Fiber. Every route answers in JSON.</p>
              {API.map((group) => (
                <div key={group.group} className="api-group">
                  <h3>{group.group}</h3>
                  <p>{group.note}</p>
                  <dl className="terms api">
                    {group.routes.map((route) => (
                      <div key={route.path}>
                        <dt>
                          <b>{route.method}</b>
                          {route.path}
                        </dt>
                        <dd>{route.body}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
              <pre>
                <code>curl https://lightkey-production.up.railway.app/api/issuer/catalog</code>
              </pre>
            </section>

            <section id="run" aria-labelledby="run-heading">
              <h2 id="run-heading">Run it yourself</h2>
              <p>
                Needs macOS or Linux, Node.js 22 or later, Python 3, <code>curl</code> and <code>openssl</code>.
              </p>
              <pre>
                <code>
                  <span>git clone {REPO} && cd lightkey</span>
                  {"\n"}
                  <span>./fiber/scripts/start-all.sh</span>
                  <i> # downloads the Fiber node and starts three of them</i>
                  {"\n"}
                  <span>python3 -I fiber/scripts/bootstrap.py</span>
                  <i> # testnet faucet, then opens the two channels</i>
                  {"\n"}
                  <span>python3 -I fiber/scripts/smoke_test.py</span>
                  <i> # one sale and one failed sale, straight against the nodes</i>
                  {"\n"}
                  <span>cd app && npm install && npm run dev</span>
                  <i> # then open http://localhost:3000</i>
                </code>
              </pre>
              <p>
                The source, the tests and the full write-up are on <a href={REPO}>GitHub</a>.
              </p>
              <div className="row docs-end">
                <Link className="btn" href="/#demo">
                  Try the demo <Arrow />
                </Link>
                <a className="btn plain" href={REPO}>
                  Read the code
                </a>
              </div>
            </section>
          </article>
        </div>
      </main>

      <footer className="foot dark">
        <div className="wrap">
          <p>
            Built for the Nervos &ldquo;Show Me the Use Case&rdquo; Fiber Network hackathon, December 2026. Codes follow the open OpenPAYGO Token standard
            maintained by EnAccess.
          </p>
          <nav className="foot-links" aria-label="More">
            <Link href="/">Demo</Link>
            <a href={REPO}>GitHub</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
