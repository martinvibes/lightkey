import { readJson, respond } from "@/lib/http";
import { IssuerError, quote } from "@/lib/issuer";

export async function POST(request: Request) {
  const body = await readJson(request);
  return respond(() => {
    const serial = typeof body.serial === "string" ? body.serial.trim().toUpperCase() : "";
    const days = Number(body.days);
    if (!serial) throw new IssuerError(400, "A device serial is required.");
    return quote(serial, days);
  });
}
