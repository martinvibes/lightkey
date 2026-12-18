/**
 * The LightKey preimage: a 32-byte payment secret that carries an unlock code.
 *
 *   byte 0      version (0x01)
 *   bytes 1-4   the 9-digit code as an unsigned 32-bit integer, big-endian
 *   bytes 5-31  27 bytes from a CSPRNG
 *
 * The random tail is what keeps the code secret until payment. A 9-digit code
 * alone has only 10^9 possibilities, so anyone holding the invoice could hash
 * every code and find the match in seconds. With 216 random bits appended, the
 * payment hash reveals nothing about the code.
 *
 * This file has no imports at all, so the browser can use it to check a
 * receipt on its own.
 */

export const PREIMAGE_VERSION = 0x01;
export const MAX_CODE = 999_999_999;

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) throw new Error("not a hex string");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = "0x";
  for (const b of bytes) out += b.toString(16).padStart(2, "0");
  return out;
}

/** Builds a preimage around `code`. `random` must be 27 bytes from a CSPRNG. */
export function encodePreimage(code: string, random: Uint8Array): Uint8Array {
  if (!/^\d{9}$/.test(code)) throw new Error("unlock code must be exactly 9 digits");
  if (random.length !== 27) throw new Error("need exactly 27 random bytes");
  const value = Number(code);
  if (value > MAX_CODE) throw new Error("unlock code out of range");
  const out = new Uint8Array(32);
  out[0] = PREIMAGE_VERSION;
  new DataView(out.buffer).setUint32(1, value, false);
  out.set(random, 5);
  return out;
}

/** Reads the unlock code back out of a preimage. Throws if it is not a LightKey preimage. */
export function decodePreimage(preimageHex: string): { version: number; code: string } {
  const bytes = hexToBytes(preimageHex);
  if (bytes.length !== 32) throw new Error("preimage must be 32 bytes");
  if (bytes[0] !== PREIMAGE_VERSION) throw new Error(`unknown preimage version ${bytes[0]}`);
  const value = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1, false);
  if (value > MAX_CODE) throw new Error("preimage does not carry a 9-digit code");
  return { version: bytes[0], code: value.toString().padStart(9, "0") };
}

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01,
  0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08,
  0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

/**
 * SHA-256 in plain JavaScript. WebCrypto would do, but browsers only expose it
 * on https pages, and the receipt check should work wherever the demo is opened.
 */
export function sha256(bytes: Uint8Array): Uint8Array {
  const length = bytes.length;
  const padded = new Uint8Array((((length + 9 + 63) >> 6) << 6));
  padded.set(bytes);
  padded[length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor((length * 8) / 2 ** 32), false);
  view.setUint32(padded.length - 4, (length * 8) >>> 0, false);

  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + s1 + ch + K[i] + w[i]) >>> 0;
      const s0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (s0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) outView.setUint32(i * 4, h[i], false);
  return out;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  return bytesToHex(sha256(bytes));
}

/** True when `preimageHex` is the secret behind `paymentHash`. */
export async function preimageMatchesHash(preimageHex: string, paymentHash: string): Promise<boolean> {
  return (await sha256Hex(hexToBytes(preimageHex))) === paymentHash.toLowerCase();
}

/** "123456789" -> "123 456 789" */
export function groupCode(code: string): string {
  return code.replace(/(\d{3})(?=\d)/g, "$1 ");
}
