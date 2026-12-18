"""Funds the three local Fiber nodes from the CKB testnet faucet and opens the
two channels the demo needs: agent -> hub and hub -> issuer.

Safe to re-run: every step checks what already exists and skips it.

usage: python3 -I bootstrap.py [--channel-ckb 9000] [--faucet-ckb 100000]
"""
import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ckb_address import encode as encode_address  # noqa: E402
from peer_address import peer_address  # noqa: E402

RPC = {"issuer": 8237, "hub": 8247, "agent": 8257}
P2P = {"issuer": 8238, "hub": 8248, "agent": 8258}
CKB_RPC = os.environ.get("CKB_RPC_URL", "https://testnet.ckbapp.dev/")
FAUCET = "https://faucet-api.nervos.org/claim_events"
SECP = "0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8"
CKB = 10**8

# Show progress line by line even when the output is piped to a file.
sys.stdout.reconfigure(line_buffering=True)


def post(url, payload, headers=None, timeout=30):
    # Some public endpoints refuse Python's default user agent.
    base = {"content-type": "application/json", "accept": "application/json", "user-agent": "lightkey-bootstrap/1.0"}
    req = urllib.request.Request(url, json.dumps(payload).encode(), {**base, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.load(res)


def rpc(node, method, params=None):
    out = post(f"http://127.0.0.1:{RPC[node]}", {"id": 1, "jsonrpc": "2.0", "method": method, "params": [params] if params is not None else []})
    if "error" in out:
        raise RuntimeError(f"{node}.{method}: {out['error']['message']}")
    return out["result"]


def onchain_ckb(lock_args):
    out = post(CKB_RPC, {"id": 1, "jsonrpc": "2.0", "method": "get_cells_capacity", "params": [
        {"script": {"code_hash": SECP, "hash_type": "type", "args": lock_args}, "script_type": "lock"}]})
    result = out.get("result")
    return int(result["capacity"], 16) // CKB if result else 0


def wait_for(label, check, timeout=600, every=8):
    started = time.time()
    while True:
        value = check()
        if value:
            return value
        if time.time() - started > timeout:
            raise SystemExit(f"timed out waiting for {label}")
        print(f"  waiting for {label} ({int(time.time() - started)}s)")
        time.sleep(every)


def ready_channel(node, peer):
    for ch in rpc(node, "list_channels", {})["channels"]:
        if ch["pubkey"] == peer and ch["funding_udt_type_script"] is None:
            return ch
    return None


def open_channel(node, peer_name, pub, ckb):
    existing = ready_channel(node, pub[peer_name])
    if existing:
        print(f"{node} -> {peer_name}: channel exists ({existing['state']['state_name']})")
    else:
        rpc(node, "open_channel", {"pubkey": pub[peer_name], "funding_amount": hex(ckb * CKB), "public": True})
        print(f"{node} -> {peer_name}: opening a {ckb} CKB channel")
    wait_for(
        f"{node} -> {peer_name} channel",
        lambda: (ready_channel(node, pub[peer_name]) or {}).get("state", {}).get("state_name") == "ChannelReady",
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--channel-ckb", type=int, default=9000, help="size of each channel")
    parser.add_argument("--faucet-ckb", type=int, default=100000, choices=[10000, 100000, 300000])
    args = parser.parse_args()

    info = {n: rpc(n, "node_info") for n in RPC}
    pub = {n: info[n]["pubkey"] for n in RPC}
    lock = {n: info[n]["default_funding_lock_script"]["args"] for n in RPC}
    print("fiber", info["hub"]["version"])

    # Connect with full, saved addresses, so the nodes find each other again
    # after a restart. Harmless when they are already connected.
    for node, peer in (("hub", "issuer"), ("agent", "hub")):
        rpc(node, "connect_peer", {"address": peer_address(P2P[peer], pub[peer]), "save": True})
    time.sleep(2)
    print("peers connected: agent - hub - issuer")

    # Every node needs CKB: the two that fund a channel need its size, and the
    # accepting side of each channel puts in a small reserve.
    need = {"agent": args.channel_ckb + 200, "hub": args.channel_ckb + 400, "issuer": 400}
    for name in RPC:
        have = onchain_ckb(lock[name])
        address = encode_address(SECP, "type", lock[name], "ckt")
        if have >= need[name] or ready_channel(name, pub["hub" if name != "hub" else "issuer"]):
            print(f"{name}: {have} CKB on chain, enough")
            continue
        print(f"{name}: {have} CKB on chain, asking the faucet for {args.faucet_ckb} at {address}")
        try:
            post(FAUCET, {"claim_event": {"address_hash": address, "amount": str(args.faucet_ckb)}},
                 {"origin": "https://faucet.nervos.org", "referer": "https://faucet.nervos.org/"})
        except urllib.error.HTTPError as err:
            raise SystemExit(f"the faucet refused ({err.code}). Fund {address} by hand at https://faucet.nervos.org and re-run.")
        time.sleep(2)

    for name in RPC:
        if not ready_channel(name, pub["hub" if name != "hub" else "issuer"]):
            wait_for(f"faucet funds for {name}", lambda n=name: onchain_ckb(lock[n]) >= need[n], timeout=900)

    # One at a time: the hub cannot fund its own channel and its reserve for
    # the agent's channel from the same unconfirmed cell.
    open_channel("hub", "issuer", pub, args.channel_ckb)
    open_channel("agent", "hub", pub, args.channel_ckb)

    # The agent learns the hub -> issuer channel by gossip; give it a moment.
    wait_for("route to appear in the agent's graph", lambda: len(rpc("agent", "graph_channels", {})["channels"]) >= 2, timeout=180, every=5)
    print("ready: agent -> hub -> issuer")


if __name__ == "__main__":
    main()
