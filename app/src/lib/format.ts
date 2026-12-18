/** Formatting helpers that are safe to use in the browser. */

export function formatUnits(amount: string | bigint, decimals = 8, digits = 2): string {
  const value = typeof amount === "string" ? BigInt(amount) : amount;
  const unit = BigInt(10) ** BigInt(decimals);
  const scale = BigInt(10) ** BigInt(digits);
  const scaled = (value * scale + unit / BigInt(2)) / unit; // rounded
  const whole = scaled / scale;
  const frac = (scaled % scale).toString().padStart(digits, "0");
  return `${whole.toLocaleString("en-US")}.${frac}`;
}

export function shortHex(hex: string, head = 10, tail = 6): string {
  return hex.length <= head + tail + 1 ? hex : `${hex.slice(0, head)}…${hex.slice(-tail)}`;
}

export function daysLabel(days: number): string {
  return days === 1 ? "1 day" : `${days} days`;
}

export function timeAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  return `${Math.floor(s / 3600)} h ago`;
}
