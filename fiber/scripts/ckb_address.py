"""Encode a CKB lock script as a full-format (bech32m) address.

usage: python3 -I ckb_address.py <code_hash> <hash_type> <args> [ckt|ckb]
"""
import sys

CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l"
BECH32M_CONST = 0x2BC830A3
HASH_TYPE = {"data": 0x00, "type": 0x01, "data1": 0x02, "data2": 0x04}


def _polymod(values):
    gen = [0x3B6A57B2, 0x26508E6D, 0x1EA119FA, 0x3D4233DD, 0x2A1462B3]
    chk = 1
    for v in values:
        top = chk >> 25
        chk = (chk & 0x1FFFFFF) << 5 ^ v
        for i in range(5):
            chk ^= gen[i] if ((top >> i) & 1) else 0
    return chk


def _hrp_expand(hrp):
    return [ord(c) >> 5 for c in hrp] + [0] + [ord(c) & 31 for c in hrp]


def _to_5bit(data):
    acc = bits = 0
    out = []
    for b in data:
        acc = (acc << 8) | b
        bits += 8
        while bits >= 5:
            bits -= 5
            out.append((acc >> bits) & 31)
    if bits:
        out.append((acc << (5 - bits)) & 31)
    return out


def encode(code_hash, hash_type, args, hrp="ckt"):
    payload = bytes([0x00]) + bytes.fromhex(code_hash[2:]) + bytes([HASH_TYPE[hash_type]]) + bytes.fromhex(args[2:])
    data = _to_5bit(payload)
    polymod = _polymod(_hrp_expand(hrp) + data + [0] * 6) ^ BECH32M_CONST
    checksum = [(polymod >> 5 * (5 - i)) & 31 for i in range(6)]
    return hrp + "1" + "".join(CHARSET[d] for d in data + checksum)


if __name__ == "__main__":
    code_hash, hash_type, args = sys.argv[1:4]
    hrp = sys.argv[4] if len(sys.argv) > 4 else "ckt"
    print(encode(code_hash, hash_type, args, hrp))
