# LightKey

Sell a day of light from one float.

LightKey lets a shop agent sell unlock codes for pay-as-you-go solar kits with no account, prepaid balance or credit line at the solar company. The unlock code travels inside the secret that completes a Fiber payment, so the agent's money leaves only if the code arrives.

Built for the Nervos "Show Me the Use Case" Fiber Network hackathon, December 2026.

![The demo after a sale: the agent's phone shows the code, the payment has crossed two Fiber hops, and the lamp over the kit is lit](docs/demo.png)

**Hosted demo:** https://lightkey-production.up.railway.app. It runs three Fiber nodes on CKB testnet, and every sale you make there is a real two-hop payment. Nothing to install and no wallet needed.

To run it on your own machine instead, see [Run it yourself](#run-it-yourself).

## The problem

A pay-as-you-go solar kit is sold on instalments. It has no internet connection. It stays on while it has credit, and credit is added by typing a 9-digit code on its keypad. 10.2 million solar kits were sold in 2025, 5.11 million of them on pay-as-you-go, and Nigeria alone bought 1.13 million ([GOGLA, June 2026](https://gogla.org/wp-content/uploads/2026/06/GOGLA_Global-Off-Grid-Solar-Market-Report_2026_DEF3.pdf)).

In West Africa most instalments are paid in cash at an agent, not by mobile money ([GSMA](https://www.gsma.com/mobilefordevelopment/blog/west-africa-has-the-growth-potential-been-tapped-for-pay-as-you-go-utilities/)). For an agent to hand over a code today, one side has to trust the other first. Either the agent prepays the solar company for a stock of credit, called float, or the company lets the agent sell on credit ([CGAP](https://cgap.org/node/3158)). Each company an agent works with means another account and another balance tied up.

LightKey removes that one step of trust. The agent keeps a single balance in its own Fiber node and buys one code at a time from any company it can route a payment to. Neither side lends to the other, on any sale.

What this project has not shown is demand. Agent float and commissions are documented. Solar companies selling codes to resellers they have not vetted is not an existing practice that could be found, and whether they want it is a question for operators, not for code.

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

## Why Fiber

- **The seller chooses the secret.** `new_invoice` accepts a `payment_preimage`, so the company's node can issue an invoice whose secret is the code.
- **The buyer's node hands the secret back.** After `send_payment`, `get_payment` returns `payment_preimage` once the status is `Success`. No separate delivery channel exists to fail.
- **One channel reaches every company.** Payments route through a hub, so an agent funds one channel and can buy from any issuer on the network. The hub takes 0.1%.
- **A sale costs less than it earns.** In the test below, a 70 CKB sale settles across two hops in about a quarter of a second for a 0.07 CKB fee. A sale of this size cannot carry an on-chain transaction each time.
- **Channels can hold a stablecoin.** A company selling seven days of light at a fixed price should not carry CKB's price swings. Fiber channels take a stablecoin with one extra parameter, `udt_type_script`. LightKey has the switch for RUSD on testnet (`LIGHTKEY_ASSET=RUSD`), but it has not been run. See the limits below.

The pattern itself is not new. Fiber's own tutorial "Unlock Encrypted Data with a Fiber Payment" ([fiber.world](https://www.fiber.world/docs/build/interactive-tutorials)) sells a decryption key the same way. LightKey applies it where it fits unusually well: the thing being bought is small enough to be the secret itself, costs the seller nothing to produce, and is checked by a device that never goes online.

## Try the demo

Open https://lightkey-production.up.railway.app and scroll to the phone, or press **Try the demo**.

1. Press **Sell 3 days**. The float on the phone drops by 30.03 CKB and a 9-digit code appears.
2. Type the code on the kit, or press **Type it on the kit**. The lamp lights. The kit checks the code in your browser with its own key and never calls the server, so this step works with your connection off.
3. Enter the same code again. The kit answers `CODE ALREADY USED`. Enter any nine digits of your own and it answers `WRONG CODE`.
4. Scroll down to **Check it in your browser**. Your browser recovers the invoice's signer and computes the sha256 of the secret; both should match what the company published.
5. Back at the phone, flip the **Solar company online** switch off, then press **Sell another** and sell again. The phone reports that nothing was charged and the float is the same as before. The switch turns itself back on after 90 seconds, and routes recover about 15 seconds after that.
6. Press **Skip a day** under the kit until the credit runs out. The lamp goes dark and the kit locks until the next code.

The demo is open to everyone at once. All visitors share one agent float and one outage switch, so if a sale fails with no route, someone else may have just flipped the switch: wait a minute and try again.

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

## Limits

- **The payment proves a secret was delivered, not that the code works.** An agent cannot test a code before paying. Afterwards it holds the company's signed invoice naming the kit and bundle, plus the secret. That pins a bad code on the company, but proving it to a third party still needs the kit or the company's key.
- **The hub sees the code.** Every node on the route learns the secret. The code is useless without the one physical kit it was made for, and by then it is paid for. Fiber's planned point-locked payments would hide it.
- **A stalled hop can hold the float for a while.** The money comes back when the payment times out, but until then the agent cannot sell with it.
- **Cash and keypad sit outside the exchange.** The agent still has to collect cash and someone still has to type nine digits. LightKey removes the risk between the agent and the solar company and nothing else.
- **Liquidity is assumed.** The agent needs a funded channel to a hub, and the hub needs one to each company. Who funds those, and how a company turns its takings into local currency, is not solved here.
- **Regulation.** Paying in a stablecoin needs a licence in some markets and is not lawful in others. This is a testnet demonstration, not a product cleared for any country.

## Run it yourself

Needs macOS or Linux, Node.js 22 or later, Python 3, `curl` and `openssl`.

```sh
./fiber/scripts/start-all.sh             # downloads fnn v0.10.1 (checksum verified), creates and starts three nodes
python3 -I fiber/scripts/bootstrap.py    # testnet faucet, then opens the two channels; a few minutes
python3 -I fiber/scripts/smoke_test.py   # one sale and one failed sale, straight against the nodes
cd app && npm install && npm run dev     # then open http://localhost:3000
```

The smoke test needs no web app. Its output on the demo nodes:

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

Unit tests cover the secret's layout, signer recovery against a real testnet invoice, and the kit's behaviour:

```sh
cd app && npm test
```

`./fiber/scripts/stop-all.sh` stops the nodes and `start-all.sh` brings them back; they reconnect to each other on their own. To put the demo on a server, see [deploy/README.md](deploy/README.md).

## What is in the repository

| Path | What it holds |
| --- | --- |
| [app/src/lib/issuer.ts](app/src/lib/issuer.ts) | The solar company's side: kits, code numbering, quotes, invoices |
| [app/src/lib/agent.ts](app/src/lib/agent.ts) | The agent's side: the seven checks, paying, reading the code out of the secret |
| [app/src/lib/preimage.ts](app/src/lib/preimage.ts) | The 32-byte layout, and a sha256 that also runs in the browser |
| [app/src/lib/invoice.ts](app/src/lib/invoice.ts) | Recovers who signed a Fiber invoice |
| [app/src/lib/device.ts](app/src/lib/device.ts) | The simulated kit: code entry, credit, lock |
| [app/src/lib/fiber.ts](app/src/lib/fiber.ts) | A small JSON-RPC client for a Fiber node |
| [app/src/lib/network.ts](app/src/lib/network.ts) | Channel balances and the "issuer unreachable" switch |
| [app/src/app/api/](app/src/app/api/) | The company's public API (`issuer/`), the agent's (`agent/`), and the demo controls (`network/`) |
| [app/src/components/](app/src/components/) | The page: phone, payment wire, kit and lamp, receipt, sales log |
| [fiber/scripts/](fiber/scripts/) | Node setup, funding, channels, and the smoke test |
| [Dockerfile](Dockerfile), [deploy/](deploy/) | The hosted demo: one container for Railway, or a one-command setup for a plain server |

## What comes next

- A real kit. EnAccess publishes [reference firmware](https://github.com/EnAccess/OpenPAYGO-HW) for a microcontroller and keypad, and the codes this demo sells should unlock it unchanged.
- A stablecoin channel, so the price of a day of light is fixed.
- The agent's node on the agent's own phone, or hosted for them, with the app as a thin client.
- More than one solar company behind the same hub, which is the point of holding one float.
- Conversations with operators and agents, to find out whether open reselling is something they want.

## Credits

Codes follow the OpenPAYGO Token standard by [EnAccess](https://enaccess.org) (MIT). Payments run on the [Fiber Network](https://github.com/nervosnetwork/fiber) by Nervos.
