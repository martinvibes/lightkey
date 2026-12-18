"""Full p2p address of a Fiber node, from its port and public key.

A node asked to connect to a bare address such as /ip4/127.0.0.1/tcp/8238 does
connect, but cannot save the address, and then does not find the peer again
after a restart. The address has to end in /p2p/<peer id>.
"""
import hashlib

_BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def peer_id(pubkey_hex: str) -> str:
    """The sha256 multihash of the node's public key, in base58."""
    value = int.from_bytes(b"\x12\x20" + hashlib.sha256(bytes.fromhex(pubkey_hex)).digest(), "big")
    out = ""
    while value:
        value, rem = divmod(value, 58)
        out = _BASE58[rem] + out
    return out


def peer_address(port: int, pubkey_hex: str, host: str = "127.0.0.1") -> str:
    return f"/ip4/{host}/tcp/{port}/p2p/{peer_id(pubkey_hex)}"
