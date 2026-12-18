/**
 * Read-only view of the three Fiber nodes for the demo's network strip, plus
 * the one demo control: cutting the hub's link to the issuer for a short time
 * so a visitor can watch a sale fail without any money moving.
 */
import { asset, config } from "./config";
import { FiberNode, fromHex, peerAddress, sameScript } from "./fiber";

const agent = new FiberNode("agent", config.agentRpc);
const hub = new FiberNode("hub", config.hubRpc);
const issuer = new FiberNode("issuer", config.issuerRpc);

type Outage = { until: number; timer: ReturnType<typeof setInterval> };
const state = globalThis as unknown as { __lightkeyOutage?: Outage; __lightkeyLastDial?: number };

/**
 * Nodes that restart come back with no peers until someone dials. Reconnect
 * agent -> hub and hub -> issuer whenever a link is missing, at most once every
 * few seconds, and never the issuer link while the demo outage is on.
 */
async function reconnect(pubkeys: { hub: string; issuer: string }, linked: { agentToHub: boolean; hubToIssuer: boolean }) {
  const now = Date.now();
  if (now - (state.__lightkeyLastDial ?? 0) < 4000) return;
  const dials: Promise<unknown>[] = [];
  if (!linked.agentToHub) dials.push(agent.connectPeer(peerAddress(config.hubP2pAddr, pubkeys.hub)));
  if (!linked.hubToIssuer && !state.__lightkeyOutage) dials.push(hub.connectPeer(peerAddress(config.issuerP2pAddr, pubkeys.issuer)));
  if (dials.length === 0) return;
  state.__lightkeyLastDial = now;
  await Promise.allSettled(dials);
}

async function linkBalance(node: FiberNode, peer: string) {
  const channel = (await node.channels()).find(
    (c) => c.pubkey === peer && c.state.state_name === "ChannelReady" && sameScript(c.funding_udt_type_script, asset.udtTypeScript),
  );
  if (!channel) return null;
  const outpoint = channel.channel_outpoint ?? "";
  return {
    local: fromHex(channel.local_balance).toString(),
    remote: fromHex(channel.remote_balance).toString(),
    feePpm: Number(fromHex(channel.tlc_fee_proportional_millionths)),
    /** The on-chain transaction that locked this channel's money, so anyone can look it up. */
    fundingTx: /^0x[0-9a-f]{72}$/i.test(outpoint) ? outpoint.slice(0, 66) : null,
  };
}

export async function networkStatus() {
  const [agentInfo, hubInfo, issuerInfo] = await Promise.all([agent.nodeInfo(), hub.nodeInfo(), issuer.nodeInfo()]);
  const [agentToHub, hubToIssuer, hubPeers, agentPeers] = await Promise.all([
    linkBalance(agent, hubInfo.pubkey),
    linkBalance(hub, issuerInfo.pubkey),
    hub.peers(),
    agent.peers(),
  ]);
  const issuerLinked = hubPeers.some((p) => p.pubkey === issuerInfo.pubkey);
  await reconnect(
    { hub: hubInfo.pubkey, issuer: issuerInfo.pubkey },
    { agentToHub: agentPeers.some((p) => p.pubkey === hubInfo.pubkey), hubToIssuer: issuerLinked },
  );
  const outage = state.__lightkeyOutage;
  return {
    asset: asset.symbol,
    chain: config.currency === "Fibb" ? "mainnet" : config.currency === "Fibd" ? "devnet" : "testnet",
    version: hubInfo.version,
    nodes: { agent: agentInfo.pubkey, hub: hubInfo.pubkey, issuer: issuerInfo.pubkey },
    agentToHub,
    hubToIssuer,
    issuerLinked,
    outage: outage ? { until: outage.until } : null,
  };
}

async function heal() {
  const outage = state.__lightkeyOutage;
  if (outage) clearInterval(outage.timer);
  state.__lightkeyOutage = undefined;
  // If this fails, the next status poll dials again.
  await issuer
    .nodeInfo()
    .then((info) => hub.connectPeer(peerAddress(config.issuerP2pAddr, info.pubkey)))
    .catch(() => undefined);
}

async function cut() {
  const issuerKey = (await issuer.nodeInfo()).pubkey;
  if ((await hub.peers()).some((p) => p.pubkey === issuerKey)) await hub.disconnectPeer(issuerKey).catch(() => undefined);
}

/** Turns the simulated issuer outage on (it heals by itself after a while) or off. */
export async function setOutage(on: boolean) {
  if (!on) {
    await heal();
    return networkStatus();
  }
  if (state.__lightkeyOutage) clearInterval(state.__lightkeyOutage.timer);
  await cut();
  const until = Date.now() + config.outageSeconds * 1000;
  // Nodes try to reconnect on their own, so keep the link down until the outage ends.
  const timer = setInterval(() => {
    (Date.now() >= until ? heal() : cut()).catch(() => undefined);
  }, 2000);
  state.__lightkeyOutage = { until, timer };
  return networkStatus();
}

/**
 * Demo upkeep, not part of the product. Every visitor spends from the same
 * agent float, so once most of it is gone the issuer sends its takings back
 * through the hub and the next visitor can still buy.
 */
export async function refillDemoFloat(): Promise<boolean> {
  const [agentInfo, hubInfo] = await Promise.all([agent.nodeInfo(), hub.nodeInfo()]);
  const [agentSide, issuerSide] = await Promise.all([linkBalance(agent, hubInfo.pubkey), linkBalance(issuer, hubInfo.pubkey)]);
  if (!agentSide || !issuerSide) return false;
  const float = BigInt(agentSide.local);
  const capacity = float + BigInt(agentSide.remote);
  if (float * BigInt(3) >= capacity) return false; // more than a third of the float is left
  const amount = (BigInt(issuerSide.local) * BigInt(9)) / BigInt(10);
  if (amount <= BigInt(0)) return false;
  await issuer.keysend(agentInfo.pubkey, amount, asset.udtTypeScript);
  return true;
}
