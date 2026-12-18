<p align="center">
  <img src="docs/media/logo.svg" width="88" alt="LightKey logo" />
</p>

<h1 align="center">LightKey</h1>

<p align="center"><b>No code, no charge.</b><br/>Any shop agent can sell a day of solar light from one balance, paid over Fiber.</p>

<p align="center">
  <a href="https://lightkey-production.up.railway.app"><img alt="Live on CKB testnet" src="https://img.shields.io/badge/live-CKB%20testnet-1F8A4C?style=flat-square" /></a>
  <img alt="Fiber node v0.10.1" src="https://img.shields.io/badge/Fiber%20node-v0.10.1-0B0B0A?style=flat-square" />
  <img alt="OpenPAYGO Token codes" src="https://img.shields.io/badge/codes-OpenPAYGO%20Token-0B0B0A?style=flat-square" />
  <img alt="18 tests passing" src="https://img.shields.io/badge/tests-18%20passing-1F8A4C?style=flat-square" />
  <img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-FFC24D?style=flat-square" />
</p>

<p align="center">
  <a href="https://lightkey-production.up.railway.app"><b>Live demo</b></a> ·
  <a href="https://youtu.be/FZa2TVreYUc"><b>Demo video</b></a> ·
  <a href="https://lightkey-production.up.railway.app/docs"><b>Docs</b></a> ·
  <a href="#testnet-proof"><b>Testnet proof</b></a> ·
  <a href="#see-it"><b>Screenshots</b></a>
</p>

<p align="center">
  <a href="https://lightkey-production.up.railway.app"><img src="docs/media/banner.png" width="100%" alt="Pay for light. The code comes with it. Prepaid solar codes, sold over Fiber on Nervos CKB" /></a>
</p>

LightKey lets a shop agent sell unlock codes for pay-as-you-go solar kits with no account, prepaid balance or credit line at the solar company. The solar company puts the kit's unlock code inside the secret that completes a Fiber payment. When the agent pays, its own node hands back the secret, and with it the code. If the payment fails, no code leaves and no money moves.

The kit never goes online and needs no new firmware.

Built for the Nervos **"Show Me the Use Case"** Fiber Network Product Hackathon, December 2026.

- Live demo: https://lightkey-production.up.railway.app
- Docs, with live proof read from the nodes: https://lightkey-production.up.railway.app/docs
- Testnet proof: [below](#testnet-proof)
- Licence: MIT

> Every sale on the hosted demo is a real two-hop Fiber payment on CKB testnet. Nothing to install and no wallet needed.

---

## The problem

A pay-as-you-go solar kit is sold on instalments. It has no internet connection. It stays on while it has credit, and credit is added by typing a 9-digit code on its keypad. 10.2 million solar kits were sold in 2025, 5.11 million of them on pay-as-you-go, and Nigeria alone bought 1.13 million ([GOGLA, June 2026](https://gogla.org/wp-content/uploads/2026/06/GOGLA_Global-Off-Grid-Solar-Market-Report_2026_DEF3.pdf)).

In West Africa most instalments are paid in cash at an agent, not by mobile money ([GSMA](https://www.gsma.com/mobilefordevelopment/blog/west-africa-has-the-growth-potential-been-tapped-for-pay-as-you-go-utilities/)). For an agent to hand over a code today, one side has to trust the other first. Either the agent prepays the solar company for a stock of credit, called float, or the company lets the agent sell on credit ([CGAP](https://cgap.org/node/3158)). Each company an agent works with means another account and another balance tied up.

LightKey removes that one step of trust. The agent keeps a single balance in its own Fiber node and buys one code at a time from any company it can route a payment to. Neither side lends to the other, on any sale.

What this project has not shown is demand. Agent float and commissions are documented. Solar companies selling codes to resellers they have not vetted is not an existing practice that could be found, and whether they want it is a question for operators, not for code.

## 60-second tour for judges

1. Open the **[live demo](https://lightkey-production.up.railway.app)** and press **Sell 3 days**. The float on the phone drops by 30.03 CKB and a 9-digit code appears. That was a real payment across two Fiber channels.
2. Press **Type it on the kit**. The lamp lights. The kit checks the code in your browser with its own key and never calls the server, so this step works with your connection off.
3. Scroll to **Check it in your browser**. Your browser recovers who signed the invoice and computes the sha256 of the secret. Both match what the solar company published.
4. Back at the phone, flip **Solar company online** off, press **Sell another** and sell again. The phone reports that nothing was charged and the float is unchanged. The hub really dropped its connection.
5. Open **[`/docs`](https://lightkey-production.up.railway.app/docs#proof)**. The proof panel reads the three nodes and links each channel's funding transaction on the CKB explorer.

More to try: enter the same code a second time and the kit answers `CODE ALREADY USED`. Enter any nine digits of your own and it answers `WRONG CODE`. Press **Skip a day** under the kit until the credit runs out, and the lamp goes dark until the next code.

The demo is open to everyone at once. All visitors share one agent float and one outage switch. The switch turns itself back on after 90 seconds and routes recover about 15 seconds after that, so if a sale fails with no route, wait a minute and try again.

## See it

<p align="center">
  <a href="https://youtu.be/FZa2TVreYUc"><img src="docs/media/video.jpg" width="720" alt="Watch the LightKey demo video on YouTube" /></a><br/>
  <sub><b><a href="https://youtu.be/FZa2TVreYUc">Watch the demo video</a></b> (2 min 32 s). One sale from start to finish, then a failed sale that costs nothing.</sub>
</p>

Every frame below is the hosted demo on CKB testnet. No mock-ups.

<table>
  <tr>
    <td width="50%"><img src="docs/media/sale.jpg" alt="The demo after a sale" /><br/><sub><b>A sale.</b> The code is on the agent's phone, the payment has crossed two Fiber hops, and the lamp over the kit is lit.</sub></td>
    <td width="50%"><img src="docs/media/receipt.jpg" alt="Receipt checked in the browser" /><br/><sub><b>Check it yourself.</b> The browser recovers the invoice's signer and hashes the secret. Seven checks, all passed.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/outage.jpg" alt="A sale that failed with nothing charged" /><br/><sub><b>No code, no charge.</b> With the solar company unreachable the payment fails and the float does not move.</sub></td>
    <td><img src="docs/media/books.jpg" alt="The solar company's sales log" /><br/><sub><b>The solar company's books.</b> A code shows here only after it was paid for.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/media/docs-proof.jpg" alt="Live proof panel on the docs page" /><br/><sub><b>Live proof.</b> Node keys, channels and funding transactions, read from the nodes as you look.</sub></td>
    <td><img src="docs/media/docs-secret.jpg" alt="The 32-byte secret with the code bytes lit" /><br/><sub><b>The secret.</b> 32 bytes, four of which are the code.</sub></td>
  </tr>
</table>

## How a sale works

```mermaid
sequenceDiagram
    autonumber
    participant K as Customer's kit (offline)
    participant A as Agent's app and Fiber node
    participant H as Hub node
    participant I as Solar company's service and Fiber node
    A->>I: Price for kit SH-612256, 3 days?
    I-->>A: Signed invoice. Its hash locks a secret that holds the code
    Note over A: Checks who signed it, the price, the kit and the bundle
    A->>H: 30.03 CKB, locked to the hash
    H->>I: 30.00 CKB, locked to the same hash
    I-->>H: Secret, to collect the 30.00
    H-->>A: Secret, to collect the 30.03
    Note over A: Reads the 9-digit code out of the secret
    A->>K: Code is read out and typed on the keypad
    Note over K: Checks the code with its own key and adds 3 days
```

The company can collect only by revealing the secret, and the secret is the code. If the payment fails anywhere on the route, no secret is revealed and the agent's balance does not change.

The kit needs no internet and no new firmware. It already accepts [OpenPAYGO Token](https://github.com/EnAccess/OpenPAYGO-Token) codes, the open standard maintained by EnAccess. LightKey changes how the code is paid for, not the code.

### The secret

Fiber payment secrets are 32 bytes. LightKey lays them out like this:

| Bytes | Content |
| --- | --- |
| 0 | Version, `0x01` |
| 1 to 4 | The 9-digit code as an unsigned 32-bit integer, big-endian |
| 5 to 31 | 27 random bytes |

The random bytes are not optional. A 9-digit code has only a billion possible values, so without them anyone who saw the invoice could hash every code and find the right one without paying.

### What the agent checks before any money moves

The invoice is the company's signed statement of the deal. The agent's service refuses to pay unless all seven hold:

1. The invoice is payable to the company's known node key.
2. The signature on the invoice recovers to that same key. This is computed from the invoice string, because the node's own `parse_invoice` also accepts unsigned invoices.
3. The amount matches the company's published price list.
4. The description names this kit and this bundle (`lightkey:v1:<serial>:<days>d`).
5. The secret is locked with sha256.
6. The currency and asset are the expected ones.
7. The payment hash matches the quote.

### When something goes wrong

- **The company's node is unreachable.** The payment fails in well under a second, no secret is revealed and the float is unchanged. The demo has a switch for this: the hub really drops its connection to the issuer's node.
- **The agent's node settles the payment but loses the secret.** The company's service will serve the secret again for a paid invoice (`GET /api/issuer/receipt/<hash>`), and the agent accepts it only if its sha256 equals the payment hash.
- **A quote is abandoned.** OpenPAYGO codes are numbered, and a kit accepts each number once. The company keeps at most one payable invoice per kit. A new quote cancels the old invoice on the node first and only then reuses its number, and the number advances only when an invoice is paid.
- **A hop stalls mid-payment.** The app waits 30 seconds, then reports the payment as still in transit and keeps checking. The money is locked, not lost.

### What runs where

| Where | What runs there |
| --- | --- |
| In the browser | The agent's phone, the kit's keypad, which checks the code offline, and the receipt check, which recovers the signer and hashes the secret |
| On one server | The agent's service, which runs the seven checks and pays, and the solar company's service, which keeps the kits, the code numbers and the invoices. The two talk only over the company's HTTP API and through Fiber |
| On CKB testnet | Three Fiber nodes: the agent's, the hub's and the solar company's, joined by two channels. Each service reaches only its own node, over JSON-RPC |

## How Fiber is used

Every call below is made on a Fiber Network Node (fnn v0.10.1) over JSON-RPC.

| Purpose | Call |
| --- | --- |
| An invoice whose secret is the code | `new_invoice` with `payment_preimage` and `hash_algorithm: "sha256"`, on the solar company's node |
| Read the invoice before paying | `parse_invoice` on the agent's node, plus signer recovery from the invoice string |
| Pay across two hops | `send_payment` on the agent's node, routed through the hub, with a 30-second timeout |
| Get the code back | `get_payment` on the agent's node returns `payment_preimage` once the status is `Success` |
| Learn that an invoice was paid | `get_invoice` on the solar company's node |
| Withdraw an abandoned quote | `cancel_invoice` on the solar company's node |
| The float and the channels | `list_channels`, `list_peers` and `node_info` |
| The outage switch | `disconnect_peer` and `connect_peer` on the hub |
| Refill the shared demo float | `send_payment` with `keysend`, from the solar company back to the agent |

Why Fiber fits:

- **The seller chooses the secret.** `new_invoice` accepts a `payment_preimage`, so the company's node can issue an invoice whose secret is the code.
- **The buyer's node hands the secret back.** No separate delivery channel exists to fail.
- **One channel reaches every company.** Payments route through a hub, so an agent funds one channel and can buy from any issuer on the network. The hub takes 0.1%.
- **A sale costs less than it earns.** A 30 CKB sale settles across two hops in about a third of a second for a 0.03 CKB fee. A sale of this size cannot carry an on-chain transaction each time.
- **Channels can hold a stablecoin.** A company selling seven days of light at a fixed price should not carry CKB's price swings. Fiber channels take a stablecoin with one extra parameter, `udt_type_script`. LightKey has the switch for RUSD on testnet (`LIGHTKEY_ASSET=RUSD`), but it has not been run. See the limits below.

The pattern itself is not new. Fiber's own tutorial "Unlock Encrypted Data with a Fiber Payment" ([fiber.world](https://www.fiber.world/docs/build/interactive-tutorials)) sells a decryption key the same way. LightKey applies it where it fits unusually well: the thing being bought is small enough to be the secret itself, costs the seller nothing to produce, and is checked by a device that never goes online.

## Trust model

- **The agent pays only for a deal it can read.** Seven checks run on a signed invoice before any money moves, and the invoice names the kit and the bundle.
- **The solar company gives no credit.** It reveals the secret only to collect a payment already locked for it.
- **The hub cannot keep the money.** It can forward a payment locked to the hash or let it time out. It cannot collect without the secret.
- **A code cannot be guessed from the invoice.** 27 random bytes sit beside the code in the secret.
- **A code cannot be sold twice.** One payable invoice per kit, and the kit refuses a code number it has already accepted.
- **Redelivery does not have to be trusted.** A secret served again by the company is accepted only if its sha256 equals the payment hash.
- **The kit trusts only its own key.** It checks the code offline with the key it was made with.

## Why there is no wallet button

A CKB wallet holds coins on the chain. It cannot send a Fiber payment: that takes a Fiber node with money already locked in a channel. So the demo hands every visitor an agent's node that is already funded, the way a shop agent's phone would be. The coins are testnet CKB with no money value, and the payments are real Fiber payments all the same.

## What is real and what is simulated

Real:

- Three Fiber Network nodes (v0.10.1) on CKB testnet, with funded channels from agent to hub and hub to issuer.
- The invoice: created by the issuer's node with a chosen secret and sha256, and signed by it.
- The two-hop payment, the hub's fee, and the secret handed back by the agent's own node.
- The codes: generated and checked with EnAccess's OpenPAYGO library, the algorithm real kits run. The JavaScript and Python reference libraries were compared and give identical codes.
- The failure: the hub really drops its connection to the issuer's node.

Simulated:

- The kit is a keypad in the browser, not hardware. It runs the same code check a real kit runs.
- The agent's app and the solar company's service run in one server process. They talk only over the company's public HTTP API and through Fiber, but they are not on separate machines.
- All three nodes run on one machine, so the timings say nothing about real network distance.
- The customer's cash, and the reading-out of the code, are left to the imagination.
- Prices are in testnet CKB, not a stablecoin.
- Every visitor spends the same agent float. When it runs low, the issuer sends its takings back so the next visitor can still buy.

## Honest limits

- **The payment proves a secret was delivered, not that the code works.** An agent cannot test a code before paying. Afterwards it holds the company's signed invoice naming the kit and bundle, plus the secret. That pins a bad code on the company, but proving it to a third party still needs the kit or the company's key.
- **The hub sees the code.** Every node on the route learns the secret. The code is useless without the one physical kit it was made for, and by then it is paid for. Fiber's planned point-locked payments would hide it.
- **A stalled hop can hold the float for a while.** The money comes back when the payment times out, but until then the agent cannot sell with it.
- **Cash and keypad sit outside the exchange.** The agent still has to collect cash and someone still has to type nine digits. LightKey removes the risk between the agent and the solar company and nothing else.
- **Liquidity is assumed.** The agent needs a funded channel to a hub, and the hub needs one to each company. Who funds those, and how a company turns its takings into local currency, is not solved here.
- **Regulation.** Paying in a stablecoin needs a licence in some markets and is not lawful in others. This is a testnet demonstration, not a product cleared for any country.

## Testnet proof

The hosted demo runs three Fiber nodes on CKB testnet. The same facts are read live from the nodes at [`/docs#proof`](https://lightkey-production.up.railway.app/docs#proof).

| | |
| --- | --- |
| Agent node | `0232c89257318bb047e4adf06944fa9b8b0427089db8e57f929956e0c5de10fe08` |
| Hub node | `020287c0ef29435ef956e473c08dab77f3bccdae46701f42a04a23923c597838a3` |
| Solar company node | `03c7230f67b67b5e343f38b1c1bde13f0beec26af9f10e2f010625690f5457ee9a` |
| Channel, agent to hub | Funded by [`0x1f255446…1950a516`](https://testnet.explorer.nervos.org/transaction/0x1f25544601db44eb9cc002ef71dcaaf2b197ec409d4243756ac0947c1950a516), block 23,427,694 |
| Channel, hub to solar company | Funded by [`0x40b60126…c1ddf829`](https://testnet.explorer.nervos.org/transaction/0x40b601267012d7e75d9a7c3c91ce3c5d21cc5431e719150007ac732ac1ddf829), block 23,427,685 |

Each funding transaction locked 9,100 CKB into its channel.

One sale made through the hosted demo's own interface on 18 December 2026:

| | |
| --- | --- |
| Sale | 3 days for kit `SH-931159`, 30.00 CKB |
| Code delivered | `606 578 514` |
| Settled in | 320 ms, with a 0.03 CKB route fee |
| Payment hash | `0x89a1ac581a46bf86c1b8301db0045a2efacd8b3bcd12284e94ca00a26879645b` |
| Agent's side of its channel | 8,619.72 CKB before, 8,589.69 CKB after |

With the solar company switched off, the next attempt reported "No route to the solar company right now, so nothing was sent" and the float stayed at 8,589.69 CKB.

## Run it yourself

Needs macOS or Linux, Node.js 22 or later, Python 3, `curl` and `openssl`.

```sh
git clone https://github.com/martinvibes/lightkey && cd lightkey
./fiber/scripts/start-all.sh             # downloads fnn v0.10.1 (checksum verified), creates and starts three nodes
python3 -I fiber/scripts/bootstrap.py    # testnet faucet, then opens the two channels; a few minutes
python3 -I fiber/scripts/smoke_test.py   # one sale and one failed sale, straight against the nodes
cd app && npm install && npm run dev     # then open http://localhost:3000
```

The smoke test needs no web app. Its output on a local set of nodes:

```
[1] agent -> hub -> issuer, 70 CKB for code 691836017
    status            : Success in 0.26s
    preimage returned : 0x01293c947190859ab998b65fc2dea779eba56a91faf33f7cfa2c28366c87c4a1
    code from preimage: 691836017  (matches: True)
    agent paid        : 70.0700 CKB (fee 0.0700)
    issuer received   : 70.0000 CKB
    issuer invoice    : Paid

[2] issuer unreachable: hub drops its link to the issuer
    status            : Failed in 0.26s
    error             : Build payment route error: Failed to build route, PathFind error: no path found
    preimage returned : None
    agent balance     : 792.2900 -> 792.2900 CKB (unchanged: True)
    link restored

ALL CHECKS PASSED
```

Everything has a default that suits the local nodes. These can be changed:

| Variable | What it is |
| --- | --- |
| `ISSUER_RPC_URL`, `HUB_RPC_URL`, `AGENT_RPC_URL` | JSON-RPC addresses of the three nodes. Default to ports 8237, 8247 and 8257 on `127.0.0.1` |
| `LIGHTKEY_ASSET` | `CKB` (default), or `RUSD` for a stablecoin channel on testnet. The RUSD path has not been run |
| `LIGHTKEY_PRICE_PER_DAY` | Wholesale price of one day, in base units. Defaults to 10 CKB |
| `LIGHTKEY_ISSUER_NAME` | The solar company's name. Defaults to `Sunhaven Solar` |
| `LIGHTKEY_DATA_DIR` | Where the sales records are kept. Defaults to `./data` |
| `FIBER_CURRENCY` | `Fibt` for testnet (default), `Fibd` for a devnet, `Fibb` for mainnet |

`./fiber/scripts/stop-all.sh` stops the nodes and `start-all.sh` brings them back; they reconnect to each other on their own. To put the demo on a server, see [deploy/README.md](deploy/README.md).

## Development

```sh
cd app
npm test             # 18 tests: the secret's layout, signer recovery against a real testnet invoice, the kit's behaviour
npx tsc --noEmit
npm run lint
npm run build
```

| Path | What it holds |
| --- | --- |
| [app/src/lib/issuer.ts](app/src/lib/issuer.ts) | The solar company's side: kits, code numbering, quotes, invoices |
| [app/src/lib/agent.ts](app/src/lib/agent.ts) | The agent's side: the seven checks, paying, reading the code out of the secret |
| [app/src/lib/preimage.ts](app/src/lib/preimage.ts) | The 32-byte layout, and a sha256 that also runs in the browser |
| [app/src/lib/invoice.ts](app/src/lib/invoice.ts) | Recovers who signed a Fiber invoice |
| [app/src/lib/device.ts](app/src/lib/device.ts) | The simulated kit: code entry, credit, lock |
| [app/src/lib/fiber.ts](app/src/lib/fiber.ts) | A small JSON-RPC client for a Fiber node |
| [app/src/lib/network.ts](app/src/lib/network.ts) | Channel balances, funding transactions and the "issuer unreachable" switch |
| [app/src/app/api/](app/src/app/api/) | The company's public API (`issuer/`), the agent's (`agent/`), and the demo controls (`network/`) |
| [app/src/app/docs/](app/src/app/docs/) | The docs page, with the live proof panel |
| [app/src/components/](app/src/components/) | The demo: phone, payment wire, kit and lamp, receipt, sales log |
| [fiber/scripts/](fiber/scripts/) | Node setup, funding, channels, and the smoke test |
| [Dockerfile](Dockerfile), [deploy/](deploy/) | The hosted demo: one container for Railway, or a one-command setup for a plain server |

## What's next

- A real kit. EnAccess publishes [reference firmware](https://github.com/EnAccess/OpenPAYGO-HW) for a microcontroller and keypad, and the codes this demo sells should unlock it unchanged.
- A stablecoin channel, so the price of a day of light is fixed.
- The agent's node on the agent's own phone, or hosted for them, with the app as a thin client.
- More than one solar company behind the same hub, which is the point of holding one float.
- Conversations with operators and agents, to find out whether open reselling is something they want.

## Credits

Codes follow the OpenPAYGO Token standard by [EnAccess](https://enaccess.org) (MIT). Payments run on the [Fiber Network](https://github.com/nervosnetwork/fiber) by Nervos.

[Demo video](https://youtu.be/FZa2TVreYUc): the music is "Piano Reflections" by Ahjay Stelino, from [Mixkit](https://mixkit.co/free-stock-music/tag/calm/) (Mixkit Stock Music Free License). The sound effects are from [Pixabay](https://pixabay.com/sound-effects/) (Pixabay Content License). The voice is the author's own.
