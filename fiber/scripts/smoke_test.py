"""End-to-end check of the LightKey mechanism on the three local Fiber nodes.

1. Issuer creates an invoice whose sha256 preimage carries an unlock code.
2. Agent pays it through the hub (two hops).
3. Agent's own node returns the preimage; the code is read out of it.
4. Failure case: the hub drops its link to the issuer, the agent pays a fresh
   invoice, the payment fails and the agent's balance is unchanged.

usage: python3 -I smoke_test.py [--skip-failure-case]
"""
import hashlib
import json
import os
import struct
import sys
import time
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from peer_address import peer_address  # noqa: E402

RPC = {"issuer": 8237, "hub": 8247, "agent": 8257}
ISSUER_P2P_PORT = 8238
CKB = 10**8

# Show progress line by line even when the output is piped to a file.
sys.stdout.reconfigure(line_buffering=True)


def rpc(node, method, params=None):
    body = json.dumps({"id": 1, "jsonrpc": "2.0", "method": method, "params": [params] if params is not None else []})
    req = urllib.request.Request(f"http://127.0.0.1:{RPC[node]}", body.encode(), {"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as res:
        out = json.load(res)
    if "error" in out:
        raise RuntimeError(f"{node}.{method}: {out['error']}")
    return out["result"]


def make_preimage(code: int) -> bytes:
    """version byte | 9-digit code as u32 | 27 random bytes (216 bits of entropy)."""
    return bytes([1]) + struct.pack(">I", code) + os.urandom(27)


def read_code(preimage_hex: str) -> str:
    raw = bytes.fromhex(preimage_hex[2:])
    assert raw[0] == 1, "unknown preimage version"
    return f"{struct.unpack('>I', raw[1:5])[0]:09d}"


def local_balance(node, peer_pubkey):
    for ch in rpc(node, "list_channels", {})["channels"]:
        if ch["pubkey"] == peer_pubkey:
            return int(ch["local_balance"], 16)
    raise RuntimeError(f"{node} has no channel with {peer_pubkey[:12]}")


def sell(code: int, ckb_amount: int, label: str):
    preimage = make_preimage(code)
    payment_hash = "0x" + hashlib.sha256(preimage).hexdigest()
    invoice = rpc("issuer", "new_invoice", {
        "amount": hex(ckb_amount * CKB),
        "currency": "Fibt",
        "description": label,
        "payment_preimage": "0x" + preimage.hex(),
        "hash_algorithm": "sha256",
        "expiry": hex(600),
    })
    assert invoice["invoice"]["data"]["payment_hash"] == payment_hash, "issuer node hashed differently"

    started = time.time()
    rpc("agent", "send_payment", {"invoice": invoice["invoice_address"], "timeout": hex(30)})
    while True:
        payment = rpc("agent", "get_payment", {"payment_hash": payment_hash})
        if payment["status"] in ("Success", "Failed") or time.time() - started > 40:
            break
        time.sleep(0.25)
    return payment, payment_hash, "0x" + preimage.hex(), time.time() - started


def main():
    pub = {n: rpc(n, "node_info")["pubkey"] for n in RPC}
    print("nodes:", {n: p[:14] + "…" for n, p in pub.items()})

    # --- success path -------------------------------------------------------
    code, price = 691836017, 70
    agent_before = local_balance("agent", pub["hub"])
    issuer_before = local_balance("issuer", pub["hub"])
    payment, payment_hash, expected, took = sell(code, price, "lightkey:v1:SN-001:7d")
    agent_after = local_balance("agent", pub["hub"])
    issuer_after = local_balance("issuer", pub["hub"])

    print(f"\n[1] agent -> hub -> issuer, {price} CKB for code {code:09d}")
    print(f"    status            : {payment['status']} in {took:.2f}s")
    print(f"    preimage returned : {payment.get('payment_preimage')}")
    assert payment["status"] == "Success", payment.get("failed_error")
    assert payment["payment_preimage"] == expected, "preimage mismatch"
    assert "0x" + hashlib.sha256(bytes.fromhex(payment["payment_preimage"][2:])).hexdigest() == payment_hash
    print(f"    code from preimage: {read_code(payment['payment_preimage'])}  (matches: {read_code(payment['payment_preimage']) == f'{code:09d}'})")
    print(f"    agent paid        : {(agent_before - agent_after) / CKB:.4f} CKB (fee {int(payment['fee'], 16) / CKB:.4f})")
    print(f"    issuer received   : {(issuer_after - issuer_before) / CKB:.4f} CKB")
    print(f"    issuer invoice    : {rpc('issuer', 'get_invoice', {'payment_hash': payment_hash})['status']}")

    if "--skip-failure-case" in sys.argv:
        return

    # --- failure path -------------------------------------------------------
    print("\n[2] issuer unreachable: hub drops its link to the issuer")
    rpc("hub", "disconnect_peer", {"pubkey": pub["issuer"]})
    time.sleep(2)
    agent_before = local_balance("agent", pub["hub"])
    try:
        payment, payment_hash, _, took = sell(786123011, 10, "lightkey:v1:SN-001:1d")
        status, error = payment["status"], payment.get("failed_error")
        leaked = payment.get("payment_preimage")
    except RuntimeError as exc:  # route building can fail synchronously
        status, error, leaked, took = "Rejected", str(exc), None, 0.0
    time.sleep(1)
    agent_after = local_balance("agent", pub["hub"])
    print(f"    status            : {status} in {took:.2f}s")
    print(f"    error             : {str(error)[:160]}")
    print(f"    preimage returned : {leaked}")
    print(f"    agent balance     : {agent_before / CKB:.4f} -> {agent_after / CKB:.4f} CKB (unchanged: {agent_before == agent_after})")
    assert leaked is None and agent_before == agent_after

    rpc("hub", "connect_peer", {"address": peer_address(ISSUER_P2P_PORT, pub["issuer"]), "save": True})
    print("    link restored")
    print("\nALL CHECKS PASSED")


if __name__ == "__main__":
    main()
